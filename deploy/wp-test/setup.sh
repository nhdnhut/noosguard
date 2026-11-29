#!/bin/sh
# Installs WordPress + WooCommerce (classic checkout, Cash on delivery), a product,
# and the NoosGuard plugin from the zip NoosGuard itself serves. Idempotent.
set -eu
cd /var/www/html
if ! wp core is-installed 2>/dev/null; then
  wp core install --url=http://wp-test --title="WP Test Shop" --admin_user=admin \
    --admin_password="$WP_TEST_ADMIN_PASSWORD" --admin_email=admin@wp-test.example --skip-email
fi
wp option update blogdescription "NoosGuard plugin test shop"
wp plugin is-installed woocommerce || wp plugin install woocommerce
wp plugin activate woocommerce
wp option update woocommerce_coming_soon no
wp option update woocommerce_store_address "1 Test Street"
wp option update woocommerce_default_country "VN"
wp option update woocommerce_currency USD
wp option update woocommerce_price_num_decimals 2
wp option update woocommerce_enable_guest_checkout yes
wp option update woocommerce_cod_settings '{"enabled":"yes","title":"Cash on delivery","description":"Pay when it arrives.","instructions":"","enable_for_methods":[],"enable_for_virtual":"yes"}' --format=json
# Classic cart and checkout (the plugin protects the classic checkout).
wp wc tool run install_pages --user=admin >/dev/null 2>&1 || true
CHECKOUT=$(wp option get woocommerce_checkout_page_id)
CART=$(wp option get woocommerce_cart_page_id)
wp post update "$CHECKOUT" --post_content='<!-- wp:shortcode -->[woocommerce_checkout]<!-- /wp:shortcode -->'
wp post update "$CART" --post_content='<!-- wp:shortcode -->[woocommerce_cart]<!-- /wp:shortcode -->'
if [ -z "$(wp post list --post_type=product --name=signal-lightstick --format=ids)" ]; then
  wp wc product create --user=admin --name="VYNTA Lightstick (test)" --slug=signal-lightstick --type=simple --regular_price=45.00 --status=publish >/dev/null
fi
# The plugin, exactly as a merchant downloads it from NoosGuard.
php -r 'copy("http://noosguard:8787/sdk/noosguard-woocommerce-1.0.0.zip", "/tmp/ng.zip") or exit(1);'
wp plugin install /tmp/ng.zip --force --activate
wp option update noosguard_wc_settings "{\"enabled\":\"yes\",\"api_base\":\"http://noosguard:8787\",\"script_base\":\"https://site.noosguard.workers.dev\",\"secret_key\":\"$WP_NG_SECRET_KEY\",\"publishable_key\":\"$WP_NG_PK\",\"webhook_secret\":\"$WP_NG_WEBHOOK_SECRET\",\"fail_mode\":\"auto\"}" --format=json --autoload=no || echo "[wp-test] NoosGuard settings unchanged"
wp rewrite structure '/%postname%/' --hard >/dev/null
echo "[wp-test] ready: http://wp-test (checkout page $CHECKOUT)"
