<?php
/**
 * Plugin Name:       NoosGuard for WooCommerce
 * Plugin URI:        https://site.noosguard.workers.dev/
 * Description:       Checks every checkout with NoosGuard before the payment is taken: the shopper's browser signs the payment with its device key (or approves in NoosID), and NoosGuard allows, holds for review or stops it.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      8.1
 * Author:            NoosForge
 * License:           MIT
 * Text Domain:       noosguard-woocommerce
 * WC requires at least: 8.0
 * WC tested up to:   9.9
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || exit;

define( 'NOOSGUARD_WC_VERSION', '1.0.0' );
define( 'NOOSGUARD_WC_FILE', __FILE__ );
define( 'NOOSGUARD_WC_DIR', plugin_dir_path( __FILE__ ) );

require_once NOOSGUARD_WC_DIR . 'includes/class-noosguard-webhook-signature.php';
require_once NOOSGUARD_WC_DIR . 'includes/class-noosguard-client.php';
require_once NOOSGUARD_WC_DIR . 'includes/class-noosguard-settings.php';
require_once NOOSGUARD_WC_DIR . 'includes/class-noosguard-checkout.php';
require_once NOOSGUARD_WC_DIR . 'includes/class-noosguard-webhook.php';
require_once NOOSGUARD_WC_DIR . 'includes/class-noosguard-admin.php';

// Orders are read and written through WooCommerce's CRUD only, so High-Performance Order Storage works.
add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
		}
	}
);

add_action(
	'plugins_loaded',
	static function () {
		if ( ! class_exists( 'WooCommerce' ) ) {
			add_action(
				'admin_notices',
				static function () {
					echo '<div class="notice notice-error"><p>' . esc_html__( 'NoosGuard for WooCommerce needs WooCommerce to be active.', 'noosguard-woocommerce' ) . '</p></div>';
				}
			);
			return;
		}
		NoosGuard_Settings::init();
		NoosGuard_Checkout::init();
		NoosGuard_Webhook::init();
		NoosGuard_Admin::init();
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( __FILE__ ),
	static function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=wc-settings&tab=noosguard' ) ) . '">' . esc_html__( 'Settings', 'noosguard-woocommerce' ) . '</a>' );
		return $links;
	}
);
