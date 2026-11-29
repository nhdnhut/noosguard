<?php
/**
 * WooCommerce → Settings → NoosGuard.
 * Secrets are stored with autoload off and never printed back into the page:
 * leaving a secret field empty keeps the saved value.
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || exit;

final class NoosGuard_Settings {

	const OPTION   = 'noosguard_wc_settings';
	const SECRETS  = array( 'secret_key', 'webhook_secret' );
	const DEFAULTS = array(
		'enabled'         => 'yes',
		'api_base'        => 'https://site.noosguard.workers.dev',
		'script_base'     => '',
		'secret_key'      => '',
		'publishable_key' => '',
		'webhook_secret'  => '',
		'fail_mode'       => 'auto',
	);

	public static function init(): void {
		add_filter( 'woocommerce_settings_tabs_array', array( __CLASS__, 'tab' ), 60 );
		add_action( 'woocommerce_settings_tabs_noosguard', array( __CLASS__, 'render' ) );
		add_action( 'woocommerce_update_options_noosguard', array( __CLASS__, 'save' ) );
		add_action( 'admin_post_noosguard_test', array( __CLASS__, 'test_connection' ) );
	}

	public static function all(): array {
		$v = get_option( self::OPTION, array() );
		return array_merge( self::DEFAULTS, is_array( $v ) ? $v : array() );
	}

	public static function get( string $key ): string {
		return (string) ( self::all()[ $key ] ?? '' );
	}

	/** Where the browser loads noosguard.js from (defaults to the API base). */
	public static function script_base(): string {
		$s = self::get( 'script_base' );
		return rtrim( '' !== $s ? $s : self::get( 'api_base' ), '/' );
	}

	public static function ready(): bool {
		return 'yes' === self::get( 'enabled' ) && '' !== self::get( 'secret_key' ) && '' !== self::get( 'publishable_key' );
	}

	public static function tab( array $tabs ): array {
		$tabs['noosguard'] = __( 'NoosGuard', 'noosguard-woocommerce' );
		return $tabs;
	}

	public static function render(): void {
		$s      = self::all();
		$status = isset( $_GET['noosguard_test'] ) ? sanitize_text_field( wp_unslash( $_GET['noosguard_test'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$msg    = get_transient( 'noosguard_test_message' );
		?>
		<h2><?php esc_html_e( 'NoosGuard checkout protection', 'noosguard-woocommerce' ); ?></h2>
		<p><?php esc_html_e( 'Get the keys and webhook secret from your NoosGuard dashboard: Integration center → WooCommerce. Use test keys (ngk_test_…, ngp_test_…) first.', 'noosguard-woocommerce' ); ?></p>
		<?php if ( $status && $msg ) : ?>
			<div class="notice notice-<?php echo 'ok' === $status ? 'success' : 'error'; ?> inline"><p><?php echo esc_html( $msg ); ?></p></div>
		<?php endif; ?>
		<?php if ( NoosGuard_Checkout::uses_block_checkout() ) : ?>
			<div class="notice notice-warning inline"><p><?php esc_html_e( 'Your checkout page uses the Checkout block. This version protects the classic checkout ([woocommerce_checkout] shortcode) only; block checkouts are not checked. Switch the checkout page to the classic shortcode to be protected.', 'noosguard-woocommerce' ); ?></p></div>
		<?php endif; ?>
		<table class="form-table" role="presentation">
			<tr>
				<th scope="row"><?php esc_html_e( 'Protection', 'noosguard-woocommerce' ); ?></th>
				<td><label><input type="checkbox" name="noosguard[enabled]" value="yes" <?php checked( 'yes', $s['enabled'] ); ?> /> <?php esc_html_e( 'Check every checkout with NoosGuard', 'noosguard-woocommerce' ); ?></label></td>
			</tr>
			<tr>
				<th scope="row"><label for="ng-api"><?php esc_html_e( 'NoosGuard API address', 'noosguard-woocommerce' ); ?></label></th>
				<td><input id="ng-api" class="regular-text" type="url" name="noosguard[api_base]" value="<?php echo esc_attr( $s['api_base'] ); ?>" required /></td>
			</tr>
			<tr>
				<th scope="row"><label for="ng-script"><?php esc_html_e( 'Browser script address (optional)', 'noosguard-woocommerce' ); ?></label></th>
				<td><input id="ng-script" class="regular-text" type="url" name="noosguard[script_base]" value="<?php echo esc_attr( $s['script_base'] ); ?>" placeholder="<?php echo esc_attr( $s['api_base'] ); ?>" />
				<p class="description"><?php esc_html_e( 'Only if your server reaches NoosGuard at a private address; shoppers always load noosguard.js from a public one.', 'noosguard-woocommerce' ); ?></p></td>
			</tr>
			<tr>
				<th scope="row"><label for="ng-sk"><?php esc_html_e( 'Secret API key', 'noosguard-woocommerce' ); ?></label></th>
				<td><input id="ng-sk" class="regular-text" type="password" autocomplete="off" name="noosguard[secret_key]" value="" placeholder="<?php echo esc_attr( '' !== $s['secret_key'] ? __( 'Saved. Leave empty to keep it.', 'noosguard-woocommerce' ) : 'ngk_test_…' ); ?>" /></td>
			</tr>
			<tr>
				<th scope="row"><label for="ng-pk"><?php esc_html_e( 'Publishable key', 'noosguard-woocommerce' ); ?></label></th>
				<td><input id="ng-pk" class="regular-text" type="text" name="noosguard[publishable_key]" value="<?php echo esc_attr( $s['publishable_key'] ); ?>" placeholder="ngp_test_…" /></td>
			</tr>
			<tr>
				<th scope="row"><label for="ng-wh"><?php esc_html_e( 'Webhook signing secret', 'noosguard-woocommerce' ); ?></label></th>
				<td><input id="ng-wh" class="regular-text" type="password" autocomplete="off" name="noosguard[webhook_secret]" value="" placeholder="<?php echo esc_attr( '' !== $s['webhook_secret'] ? __( 'Saved. Leave empty to keep it.', 'noosguard-woocommerce' ) : 'whsec_…' ); ?>" />
				<p class="description"><?php esc_html_e( 'Webhook address to paste in the NoosGuard dashboard:', 'noosguard-woocommerce' ); ?> <code><?php echo esc_html( rest_url( 'noosguard/v1/webhook' ) ); ?></code></p></td>
			</tr>
			<tr>
				<th scope="row"><label for="ng-fail"><?php esc_html_e( 'If NoosGuard cannot be reached', 'noosguard-woocommerce' ); ?></label></th>
				<td><select id="ng-fail" name="noosguard[fail_mode]">
					<option value="auto" <?php selected( 'auto', $s['fail_mode'] ); ?>><?php esc_html_e( 'Use my dashboard setting', 'noosguard-woocommerce' ); ?></option>
					<option value="open" <?php selected( 'open', $s['fail_mode'] ); ?>><?php esc_html_e( 'Let checkouts through (and note it on the order)', 'noosguard-woocommerce' ); ?></option>
					<option value="closed" <?php selected( 'closed', $s['fail_mode'] ); ?>><?php esc_html_e( 'Stop checkouts until it is back', 'noosguard-woocommerce' ); ?></option>
				</select></td>
			</tr>
		</table>
		<p><a class="button" href="<?php echo esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=noosguard_test' ), 'noosguard_test' ) ); ?>"><?php esc_html_e( 'Test connection', 'noosguard-woocommerce' ); ?></a></p>
		<?php
	}

	public static function save(): void {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			return;
		}
		check_admin_referer( 'woocommerce-settings' );
		$in  = isset( $_POST['noosguard'] ) && is_array( $_POST['noosguard'] ) ? wp_unslash( $_POST['noosguard'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$old = self::all();
		$new = array(
			'enabled'         => isset( $in['enabled'] ) ? 'yes' : 'no',
			'api_base'        => esc_url_raw( trim( (string) ( $in['api_base'] ?? '' ) ), array( 'https', 'http' ) ),
			'script_base'     => esc_url_raw( trim( (string) ( $in['script_base'] ?? '' ) ), array( 'https' ) ),
			'publishable_key' => sanitize_text_field( (string) ( $in['publishable_key'] ?? '' ) ),
			'fail_mode'       => in_array( $in['fail_mode'] ?? '', array( 'auto', 'open', 'closed' ), true ) ? $in['fail_mode'] : 'auto',
		);
		foreach ( self::SECRETS as $k ) {
			$v         = trim( sanitize_text_field( (string) ( $in[ $k ] ?? '' ) ) );
			$new[ $k ] = '' !== $v ? $v : $old[ $k ];
		}
		if ( '' === $new['api_base'] ) {
			$new['api_base'] = $old['api_base'];
		}
		update_option( self::OPTION, $new, false );
		delete_transient( 'noosguard_protection' );
	}

	public static function test_connection(): void {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			wp_die( esc_html__( 'Not allowed.', 'noosguard-woocommerce' ), 403 );
		}
		check_admin_referer( 'noosguard_test' );
		try {
			$p  = NoosGuard_Client::from_settings()->protection();
			$ok = 'ok';
			/* translators: 1: test or live, 2: fail mode */
			$msg = sprintf( __( 'Connected to NoosGuard (%1$s mode). Fail mode in your dashboard: %2$s.', 'noosguard-woocommerce' ), ! empty( $p['livemode'] ) ? 'live' : 'test', (string) ( $p['failMode'] ?? '?' ) );
		} catch ( NoosGuard_Exception $e ) {
			$ok  = 'error';
			$msg = __( 'Could not connect: ', 'noosguard-woocommerce' ) . $e->getMessage();
		}
		set_transient( 'noosguard_test_message', $msg, 60 );
		wp_safe_redirect( admin_url( 'admin.php?page=wc-settings&tab=noosguard&noosguard_test=' . $ok ) );
		exit;
	}
}
