<?php
/**
 * The protected checkout.
 *
 * Browser: before WooCommerce submits the classic checkout form, checkout.js runs
 * NoosGuard.checkout() against four small REST routes below (start → sign with
 * the device key or approve in NoosID → verdict). On ALLOW it puts the NoosGuard
 * session id in the form and submits.
 *
 * Server: the checkout is accepted only if that session belongs to this shopper's
 * WooCommerce session, matches the cart total and currency, was allowed (or
 * released after review) and has not been used for another order. If NoosGuard
 * cannot be reached, the merchant's fail mode decides.
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || exit;

final class NoosGuard_Checkout {

	const NS          = 'noosguard/v1';
	const SESSION_KEY = 'noosguard_sessions';

	public static function init(): void {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_filter( 'script_loader_tag', array( __CLASS__, 'script_tag' ), 10, 2 );
		add_action( 'woocommerce_review_order_before_submit', array( __CLASS__, 'hidden_fields' ) );
		add_action( 'woocommerce_after_checkout_validation', array( __CLASS__, 'validate' ), 20, 2 );
		add_action( 'woocommerce_checkout_order_processed', array( __CLASS__, 'order_processed' ), 10, 3 );
		add_action( 'woocommerce_payment_complete', array( __CLASS__, 'payment_complete' ), 10, 2 );
	}

	/* ------------------------------------------------------------ helpers -- */

	/** ISO 4217 minor units, independent of the shop's display decimals. */
	public static function minor_units( float $amount, string $currency ): int {
		$zero  = array( 'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'UYI', 'VND', 'VUV', 'XAF', 'XOF', 'XPF' );
		$three = array( 'BHD', 'JOD', 'KWD', 'OMR', 'TND' );
		$d     = in_array( $currency, $zero, true ) ? 0 : ( in_array( $currency, $three, true ) ? 3 : 2 );
		return (int) round( $amount * ( 10 ** $d ) );
	}

	private static function cart_amount(): array {
		WC()->cart->calculate_totals();
		$currency = get_woocommerce_currency();
		return array( self::minor_units( (float) WC()->cart->get_total( 'edit' ), $currency ), $currency );
	}

	public static function uses_block_checkout(): bool {
		$id = function_exists( 'wc_get_page_id' ) ? wc_get_page_id( 'checkout' ) : 0;
		return $id > 0 && has_block( 'woocommerce/checkout', $id );
	}

	private static function sessions(): array {
		$v = WC()->session ? WC()->session->get( self::SESSION_KEY ) : null;
		return is_array( $v ) ? $v : array();
	}

	private static function own( string $sid ): ?array {
		if ( ! preg_match( '/^[0-9a-f-]{36}$/', $sid ) ) {
			return null;
		}
		return self::sessions()[ $sid ] ?? null;
	}

	private static function error( string $code, string $message, int $status ): WP_REST_Response {
		return new WP_REST_Response( array( 'code' => $code, 'error' => $message ), $status );
	}

	/** Fail mode when NoosGuard is unreachable: the plugin setting, else the dashboard's (cached), else open. */
	public static function fail_mode(): string {
		$m = NoosGuard_Settings::get( 'fail_mode' );
		if ( 'open' === $m || 'closed' === $m ) {
			return $m;
		}
		$cached = get_transient( 'noosguard_protection' );
		return is_array( $cached ) && 'closed' === ( $cached['failMode'] ?? '' ) ? 'closed' : 'open';
	}

	private static function remember_protection( NoosGuard_Client $c ): void {
		if ( false === get_transient( 'noosguard_protection' ) ) {
			try {
				set_transient( 'noosguard_protection', $c->protection(), HOUR_IN_SECONDS );
			} catch ( NoosGuard_Exception $e ) { // phpcs:ignore Generic.CodeAnalysis.EmptyStatement.DetectedCatch
				// Not fatal: the cached value is only used when NoosGuard is down.
			}
		}
	}

	/* -------------------------------------------------------------- assets -- */

	public static function assets(): void {
		if ( ! NoosGuard_Settings::ready() || ! function_exists( 'is_checkout' ) || ! is_checkout() || is_order_received_page() || is_checkout_pay_page() ) {
			return;
		}
		wp_enqueue_script( 'noosguard-sdk', NoosGuard_Settings::script_base() . '/sdk/noosguard.js', array(), null, array( 'in_footer' => true ) ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
		wp_enqueue_script( 'noosguard-wc-checkout', plugins_url( 'assets/checkout.js', NOOSGUARD_WC_FILE ), array( 'jquery', 'noosguard-sdk' ), NOOSGUARD_WC_VERSION, array( 'in_footer' => true ) );
		wp_localize_script(
			'noosguard-wc-checkout',
			'noosguardWc',
			array(
				'routes' => array(
					'start'  => rest_url( self::NS . '/start' ),
					'enroll' => rest_url( self::NS . '/enroll' ),
					'decide' => rest_url( self::NS . '/decide' ),
					'status' => rest_url( self::NS . '/status' ),
				),
				'nonce'  => wp_create_nonce( 'wp_rest' ),
				'i18n'   => array(
					'checking' => __( 'Running the security check…', 'noosguard-woocommerce' ),
					'held'     => __( 'Your order needs a quick extra check by the shop. Keep this page open; it continues by itself once approved.', 'noosguard-woocommerce' ),
					'denied'   => __( 'This payment was stopped by the shop’s security check. If you think this is a mistake, please contact the shop.', 'noosguard-woocommerce' ),
					'failed'   => __( 'The security check could not finish. Please try again.', 'noosguard-woocommerce' ),
				),
			)
		);
	}

	public static function script_tag( string $tag, string $handle ): string {
		if ( 'noosguard-sdk' !== $handle ) {
			return $tag;
		}
		$attrs = ' data-key="' . esc_attr( NoosGuard_Settings::get( 'publishable_key' ) ) . '" data-lang="' . esc_attr( substr( get_locale(), 0, 2 ) ) . '"';
		return str_replace( ' src=', $attrs . ' src=', $tag );
	}

	public static function hidden_fields(): void {
		if ( NoosGuard_Settings::ready() ) {
			echo '<input type="hidden" name="noosguard_session" id="noosguard_session" value="" />';
			echo '<input type="hidden" name="noosguard_unavailable" id="noosguard_unavailable" value="" />';
		}
	}

	/* -------------------------------------------------------------- routes -- */

	public static function routes(): void {
		$public = array( 'permission_callback' => '__return_true' );
		register_rest_route( self::NS, '/start', array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'route_start' ) ) + $public );
		register_rest_route( self::NS, '/enroll', array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'route_enroll' ) ) + $public );
		register_rest_route( self::NS, '/decide', array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'route_decide' ) ) + $public );
		register_rest_route( self::NS, '/status', array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'route_status' ) ) + $public );
	}

	private static function boot_cart(): bool {
		if ( ! NoosGuard_Settings::ready() ) {
			return false;
		}
		if ( function_exists( 'wc_load_cart' ) ) {
			wc_load_cart();
		}
		return WC()->session && WC()->cart;
	}

	public static function route_start( WP_REST_Request $r ): WP_REST_Response {
		if ( ! self::boot_cart() ) {
			return self::error( 'not_configured', 'Checkout protection is not configured.', 503 );
		}
		if ( WC()->cart->is_empty() ) {
			return self::error( 'empty_cart', 'Your cart is empty.', 400 );
		}
		$device = (string) $r->get_param( 'deviceRef' );
		if ( ! preg_match( '/^[A-Za-z0-9_.-]{4,80}$/', $device ) ) {
			return self::error( 'bad_request', 'Invalid device reference.', 400 );
		}
		// At most 15 checks per shopper session per hour.
		$times = array_filter( (array) WC()->session->get( 'noosguard_starts' ), static fn( $t ) => $t > time() - HOUR_IN_SECONDS );
		if ( count( $times ) >= 15 ) {
			return self::error( 'rate_limited', 'Too many attempts. Please wait a few minutes.', 429 );
		}
		$times[] = time();
		WC()->session->set( 'noosguard_starts', array_values( $times ) );

		$user  = get_current_user_id();
		$email = sanitize_email( (string) $r->get_param( 'email' ) );
		if ( $user ) {
			$customer_ref = 'wp:' . $user;
			$email        = $email ? $email : (string) wp_get_current_user()->user_email;
		} else {
			if ( ! is_email( $email ) ) {
				return self::error( 'email_required', 'Enter your email address first.', 400 );
			}
			// Guests: a keyed hash of the email (never the address itself) plus this browser.
			$customer_ref = 'guest:' . substr( hash_hmac( 'sha256', strtolower( $email ), wp_salt( 'auth' ) ), 0, 16 ) . ':' . substr( hash( 'sha256', $device ), 0, 10 );
		}
		list( $amount, $currency ) = self::cart_amount();
		$order_ref                 = 'WC-' . strtoupper( wp_generate_password( 10, false ) );
		$client                    = NoosGuard_Client::from_settings();
		try {
			$start = $client->checkout_start(
				array(
					'orderRef'      => $order_ref,
					'amountCents'   => $amount,
					'currency'      => $currency,
					'customerRef'   => $customer_ref,
					'deviceRef'     => $device,
					'customerEmail' => $email ? $email : null,
					'merchantLabel' => wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
				)
			);
		} catch ( NoosGuard_Exception $e ) {
			return $e->unavailable() ? self::error( 'unavailable', 'NoosGuard is unavailable.', 503 ) : self::error( $e->ng_code, $e->getMessage(), 400 );
		}
		self::remember_protection( $client );
		$all                        = self::sessions();
		$all[ $start['sessionId'] ] = array(
			'customerRef' => $customer_ref,
			'orderRef'    => $order_ref,
			'amount'      => $amount,
			'currency'    => $currency,
			'at'          => time(),
		);
		WC()->session->set( self::SESSION_KEY, array_slice( $all, -5, null, true ) );
		return new WP_REST_Response( $start, 200 );
	}

	public static function route_enroll( WP_REST_Request $r ): WP_REST_Response {
		if ( ! self::boot_cart() ) {
			return self::error( 'not_configured', 'Checkout protection is not configured.', 503 );
		}
		$s   = self::own( (string) $r->get_param( 'sessionId' ) );
		$jwk = $r->get_param( 'publicJwk' );
		if ( ! $s || ! is_array( $jwk ) ) {
			return self::error( 'bad_request', 'Unknown checkout session.', 400 );
		}
		try {
			$ua = isset( $_SERVER['HTTP_USER_AGENT'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) ) : '';
			return new WP_REST_Response( NoosGuard_Client::from_settings()->enroll( $s['customerRef'], $jwk, $ua ), 200 );
		} catch ( NoosGuard_Exception $e ) {
			return self::error( $e->ng_code, $e->getMessage(), $e->unavailable() ? 503 : 400 );
		}
	}

	public static function route_decide( WP_REST_Request $r ): WP_REST_Response {
		if ( ! self::boot_cart() ) {
			return self::error( 'not_configured', 'Checkout protection is not configured.', 503 );
		}
		$sid    = (string) $r->get_param( 'sessionId' );
		$action = (string) $r->get_param( 'action' );
		$sig    = (string) $r->get_param( 'signature' );
		if ( ! self::own( $sid ) || ! in_array( $action, array( 'approve', 'deny' ), true ) || '' === $sig || strlen( $sig ) > 200 ) {
			return self::error( 'bad_request', 'Unknown checkout session.', 400 );
		}
		try {
			$s = NoosGuard_Client::from_settings()->decide( $sid, $action, $sig );
			return new WP_REST_Response( array( 'verdict' => $s['verdict'] ?? null, 'reasons' => $s['reasons'] ?? array() ), 200 );
		} catch ( NoosGuard_Exception $e ) {
			return self::error( $e->ng_code, $e->getMessage(), $e->unavailable() ? 503 : 400 );
		}
	}

	public static function route_status( WP_REST_Request $r ): WP_REST_Response {
		if ( ! self::boot_cart() ) {
			return self::error( 'not_configured', 'Checkout protection is not configured.', 503 );
		}
		$sid = (string) $r->get_param( 'sessionId' );
		if ( ! self::own( $sid ) ) {
			return self::error( 'bad_request', 'Unknown checkout session.', 400 );
		}
		try {
			$s = NoosGuard_Client::from_settings()->session( $sid );
			return new WP_REST_Response(
				array(
					'verdict' => $s['verdict'] ?? null,
					'review'  => $s['review']['status'] ?? null,
					'reasons' => $s['reasons'] ?? array(),
				),
				200
			);
		} catch ( NoosGuard_Exception $e ) {
			return self::error( $e->ng_code, $e->getMessage(), $e->unavailable() ? 503 : 400 );
		}
	}

	/* ---------------------------------------------------------- validation -- */

	/**
	 * @param array    $data   Posted checkout data.
	 * @param WP_Error $errors Checkout errors.
	 */
	public static function validate( $data, $errors ): void {
		if ( ! NoosGuard_Settings::ready() || $errors->has_errors() ) {
			return;
		}
		// WooCommerce verified its checkout nonce before this hook runs.
		$sid         = isset( $_POST['noosguard_session'] ) ? sanitize_text_field( wp_unslash( $_POST['noosguard_session'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Missing
		$unavailable = ! empty( $_POST['noosguard_unavailable'] ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
		WC()->session->set( 'noosguard_checked', null );
		$client = NoosGuard_Client::from_settings();

		if ( '' === $sid ) {
			if ( $unavailable ) {
				// The browser says NoosGuard is down: believe it only if this server can't reach it either.
				try {
					$client->protection();
					$errors->add( 'noosguard', __( 'The security check did not finish. Please try again.', 'noosguard-woocommerce' ) );
				} catch ( NoosGuard_Exception $e ) {
					self::apply_fail_mode( $errors, $e );
				}
				return;
			}
			$errors->add( 'noosguard', __( 'Please let the security check finish (JavaScript must be enabled), then place your order again.', 'noosguard-woocommerce' ) );
			return;
		}

		$own = self::own( $sid );
		if ( ! $own ) {
			$errors->add( 'noosguard', __( 'The security check expired. Please place your order again.', 'noosguard-woocommerce' ) );
			return;
		}
		if ( get_transient( 'noosguard_used_' . $sid ) ) {
			$errors->add( 'noosguard', __( 'This security check was already used for another order. Please place your order again.', 'noosguard-woocommerce' ) );
			return;
		}
		try {
			$s = $client->session( $sid );
		} catch ( NoosGuard_Exception $e ) {
			if ( $e->unavailable() ) {
				self::apply_fail_mode( $errors, $e );
			} else {
				$errors->add( 'noosguard', __( 'The security check could not be confirmed. Please try again.', 'noosguard-woocommerce' ) );
			}
			return;
		}
		list( $amount, $currency ) = self::cart_amount();
		if ( (int) ( $s['amountCents'] ?? -1 ) !== $amount || strtoupper( (string) ( $s['currency'] ?? '' ) ) !== $currency || $own['amount'] !== $amount ) {
			$errors->add( 'noosguard', __( 'Your cart changed during the security check. Please place your order again.', 'noosguard-woocommerce' ) );
			return;
		}
		$verdict = $s['verdict'] ?? null;
		$review  = $s['review']['status'] ?? null;
		if ( 'ALLOW' === $verdict || ( 'HOLD' === $verdict && 'RELEASED' === $review ) ) {
			WC()->session->set( 'noosguard_checked', array( 'sid' => $sid, 'verdict' => 'RELEASED' === $review ? 'RELEASED' : 'ALLOW', 'reasons' => $s['reasons'] ?? array(), 'orderRef' => $own['orderRef'] ) );
			return;
		}
		if ( 'HOLD' === $verdict && 'PENDING' === $review ) {
			$errors->add( 'noosguard', __( 'Your order is still being checked by the shop. Keep the page open; it continues by itself once approved.', 'noosguard-woocommerce' ) );
			return;
		}
		$errors->add( 'noosguard', __( 'This payment was stopped by the shop’s security check. If you think this is a mistake, please contact the shop.', 'noosguard-woocommerce' ) );
	}

	private static function apply_fail_mode( WP_Error $errors, NoosGuard_Exception $e ): void {
		if ( 'closed' === self::fail_mode() ) {
			$errors->add( 'noosguard', __( 'Checkout is paused for a few minutes while the shop’s security check is unavailable. Please try again shortly.', 'noosguard-woocommerce' ) );
			return;
		}
		WC()->session->set( 'noosguard_checked', array( 'sid' => null, 'verdict' => 'UNCHECKED', 'reasons' => array( 'noosguard_unavailable: ' . $e->getMessage() ), 'orderRef' => null ) );
	}

	/* -------------------------------------------------------------- orders -- */

	/**
	 * @param int      $order_id Order id.
	 * @param array    $posted   Posted data.
	 * @param WC_Order $order    Order.
	 */
	public static function order_processed( $order_id, $posted, $order ): void {
		$c = WC()->session ? WC()->session->get( 'noosguard_checked' ) : null;
		if ( ! is_array( $c ) || ! $order instanceof WC_Order ) {
			return;
		}
		WC()->session->set( 'noosguard_checked', null );
		if ( $c['sid'] ) {
			set_transient( 'noosguard_used_' . $c['sid'], $order->get_id(), 30 * DAY_IN_SECONDS );
			$all = self::sessions();
			unset( $all[ $c['sid'] ] );
			WC()->session->set( self::SESSION_KEY, $all );
			$order->update_meta_data( '_noosguard_session_id', $c['sid'] );
			$order->update_meta_data( '_noosguard_order_ref', (string) $c['orderRef'] );
		}
		$order->update_meta_data( '_noosguard_verdict', $c['verdict'] );
		$order->update_meta_data( '_noosguard_reasons', wp_json_encode( array_slice( (array) $c['reasons'], 0, 6 ) ) );
		$order->save();
		if ( 'UNCHECKED' === $c['verdict'] ) {
			$order->add_order_note( __( 'NoosGuard was unreachable at checkout; the order went through because your fail mode is “let checkouts through”. Review it before shipping.', 'noosguard-woocommerce' ) );
		} else {
			/* translators: 1: verdict, 2: NoosGuard session id */
			$order->add_order_note( sprintf( __( 'NoosGuard: %1$s (session %2$s).', 'noosguard-woocommerce' ), $c['verdict'], $c['sid'] ) );
		}
	}

	/**
	 * Links the gateway's transaction id to the NoosGuard session, so disputes
	 * reported by the payment provider reach the right payment.
	 *
	 * @param int    $order_id       Order id.
	 * @param string $transaction_id Gateway transaction id.
	 */
	public static function payment_complete( $order_id, $transaction_id = '' ): void {
		$order = wc_get_order( $order_id );
		if ( ! $order ) {
			return;
		}
		$sid = (string) $order->get_meta( '_noosguard_session_id' );
		$ref = (string) ( $transaction_id ? $transaction_id : $order->get_transaction_id() );
		if ( '' === $sid || '' === $ref || $order->get_meta( '_noosguard_payment_ref' ) ) {
			return;
		}
		try {
			NoosGuard_Client::from_settings()->attach_payment( $sid, $ref );
			$order->update_meta_data( '_noosguard_payment_ref', $ref );
			$order->save();
			/* translators: %s: transaction id */
			$order->add_order_note( sprintf( __( 'NoosGuard: payment %s linked to the security check.', 'noosguard-woocommerce' ), $ref ) );
		} catch ( NoosGuard_Exception $e ) {
			/* translators: %s: error */
			$order->add_order_note( sprintf( __( 'NoosGuard: could not link the payment (%s).', 'noosguard-woocommerce' ), $e->getMessage() ) );
		}
	}
}
