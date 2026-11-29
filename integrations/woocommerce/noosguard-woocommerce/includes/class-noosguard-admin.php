<?php
/**
 * Order screen: a NoosGuard box with the verdict and reasons (classic and HPOS screens).
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || exit;

final class NoosGuard_Admin {

	public static function init(): void {
		add_action( 'add_meta_boxes', array( __CLASS__, 'box' ) );
		add_action( 'admin_notices', array( __CLASS__, 'notices' ) );
	}

	public static function box(): void {
		$screen = function_exists( 'wc_get_page_screen_id' ) ? wc_get_page_screen_id( 'shop-order' ) : 'shop_order';
		add_meta_box( 'noosguard', 'NoosGuard', array( __CLASS__, 'render' ), $screen, 'side', 'high' );
	}

	/** Dashboard link: the dash host sits next to the API host (site.… → dash.…). */
	private static function dash_url( string $sid ): ?string {
		$host = (string) wp_parse_url( NoosGuard_Settings::script_base(), PHP_URL_HOST );
		if ( ! str_starts_with( $host, 'site.' ) ) {
			return null;
		}
		return 'https://dash.' . substr( $host, 5 ) . '/admin/sessions/' . rawurlencode( $sid );
	}

	/** @param WP_Post|WC_Order $post_or_order Order. */
	public static function render( $post_or_order ): void {
		$order = $post_or_order instanceof WC_Order ? $post_or_order : wc_get_order( $post_or_order->ID );
		if ( ! $order ) {
			return;
		}
		$verdict = (string) $order->get_meta( '_noosguard_verdict' );
		if ( '' === $verdict ) {
			echo '<p>' . esc_html__( 'Not checked by NoosGuard (placed before the plugin was active, or by an admin).', 'noosguard-woocommerce' ) . '</p>';
			return;
		}
		$sid     = (string) $order->get_meta( '_noosguard_session_id' );
		$reasons = json_decode( (string) $order->get_meta( '_noosguard_reasons' ), true );
		$color   = array(
			'ALLOW'     => '#1f7a45',
			'RELEASED'  => '#1f7a45',
			'UNCHECKED' => '#9a6200',
		);
		echo '<p><strong style="color:' . esc_attr( $color[ $verdict ] ?? '#b3261e' ) . '">' . esc_html( $verdict ) . '</strong></p>';
		if ( is_array( $reasons ) && $reasons ) {
			echo '<ul style="margin:0 0 8px 16px;list-style:disc">';
			foreach ( $reasons as $r ) {
				echo '<li>' . esc_html( (string) $r ) . '</li>';
			}
			echo '</ul>';
		}
		$ref = (string) $order->get_meta( '_noosguard_payment_ref' );
		if ( $ref ) {
			echo '<p>' . esc_html__( 'Payment linked:', 'noosguard-woocommerce' ) . ' <code>' . esc_html( $ref ) . '</code></p>';
		}
		if ( $sid ) {
			$url = self::dash_url( $sid );
			echo '<p><code style="font-size:11px">' . esc_html( $sid ) . '</code></p>';
			if ( $url ) {
				echo '<p><a href="' . esc_url( $url ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__( 'Open in NoosGuard', 'noosguard-woocommerce' ) . '</a></p>';
			}
		}
	}

	public static function notices(): void {
		if ( ! current_user_can( 'manage_woocommerce' ) || NoosGuard_Settings::ready() || 'yes' !== NoosGuard_Settings::get( 'enabled' ) ) {
			return;
		}
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( $screen && 'woocommerce_page_wc-settings' === $screen->id ) {
			return;
		}
		echo '<div class="notice notice-warning"><p>' . esc_html__( 'NoosGuard is not protecting your checkout yet: add your keys in WooCommerce → Settings → NoosGuard.', 'noosguard-woocommerce' ) . '</p></div>';
	}
}
