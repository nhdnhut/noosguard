<?php
/**
 * POST /wp-json/noosguard/v1/webhook. Every event is signature-checked over the
 * raw body before anything else. Events about a session that became an order
 * are written to that order's notes; a rejected review puts the order on hold.
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || exit;

final class NoosGuard_Webhook {

	public static function init(): void {
		add_action(
			'rest_api_init',
			static function () {
				register_rest_route(
					NoosGuard_Checkout::NS,
					'/webhook',
					array(
						'methods'             => 'POST',
						'callback'            => array( __CLASS__, 'handle' ),
						'permission_callback' => '__return_true', // Authenticated by the HMAC signature below.
					)
				);
			}
		);
	}

	public static function handle( WP_REST_Request $r ): WP_REST_Response {
		$event = NoosGuard_Webhook_Signature::verify( (string) $r->get_body(), $r->get_header( 'x_noosguard_signature' ), NoosGuard_Settings::get( 'webhook_secret' ) );
		if ( ! is_array( $event ) ) {
			return new WP_REST_Response( array( 'error' => $event ), 'not_configured' === $event ? 503 : 400 );
		}
		$type = (string) ( $event['event'] ?? '' );
		$data = is_array( $event['data'] ?? null ) ? $event['data'] : array();
		$sid  = (string) ( $data['sessionId'] ?? ( $data['id'] ?? '' ) );
		if ( 'integration.ping' === $type || ! preg_match( '/^[0-9a-f-]{36}$/', $sid ) ) {
			return new WP_REST_Response( array( 'received' => true ), 200 );
		}
		$orders = wc_get_orders(
			array(
				'limit'      => 1,
				'meta_key'   => '_noosguard_session_id', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_query_meta_key
				'meta_value' => $sid, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_query_meta_value
			)
		);
		$order  = $orders[0] ?? null;
		if ( ! $order ) {
			// Sessions that never became an order (held, denied, abandoned) have nothing to update.
			return new WP_REST_Response( array( 'received' => true, 'order' => null ), 200 );
		}
		$seen = (array) $order->get_meta( '_noosguard_events' );
		$id   = (string) ( $event['id'] ?? '' );
		if ( '' !== $id && in_array( $id, $seen, true ) ) {
			return new WP_REST_Response( array( 'received' => true, 'duplicate' => true ), 200 );
		}
		$seen[] = $id;
		$order->update_meta_data( '_noosguard_events', array_slice( $seen, -20 ) );
		if ( 'session.rejected' === $type && ! $order->has_status( array( 'cancelled', 'refunded', 'on-hold' ) ) ) {
			$order->update_status( 'on-hold', __( 'NoosGuard: a reviewer rejected this payment. Check it before shipping.', 'noosguard-woocommerce' ) );
		} else {
			/* translators: %s: event name */
			$order->add_order_note( sprintf( __( 'NoosGuard event: %s', 'noosguard-woocommerce' ), $type ) );
		}
		$order->save();
		return new WP_REST_Response( array( 'received' => true, 'order' => $order->get_id() ), 200 );
	}
}
