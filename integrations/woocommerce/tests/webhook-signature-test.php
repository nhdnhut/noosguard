<?php
/**
 * Plain-PHP tests for the webhook signature check (no WordPress needed):
 *   php integrations/woocommerce/tests/webhook-signature-test.php
 */

define( 'NOOSGUARD_TESTING', true );
require __DIR__ . '/../noosguard-woocommerce/includes/class-noosguard-webhook-signature.php';

$failures = 0;
function check( string $name, bool $ok ): void {
	global $failures;
	echo ( $ok ? "ok   " : "FAIL " ) . $name . PHP_EOL;
	if ( ! $ok ) {
		$failures++;
	}
}

$secret = 'whsec_test_123';
$body   = '{"id":"evt_1","event":"session.released","livemode":false,"created":"2026-11-29T00:00:00Z","data":{"sessionId":"00000000-0000-4000-8000-000000000001"}}';
$now    = 1_800_000_000;
$sign   = fn( string $s, string $b, int $t ) => 't=' . $t . ',v1=' . hash_hmac( 'sha256', $t . '.' . $b, $s );

$r = NoosGuard_Webhook_Signature::verify( $body, $sign( $secret, $body, $now ), $secret, 300, $now );
check( 'accepts a correct signature and returns the event', is_array( $r ) && 'session.released' === $r['event'] );
check( 'rejects the wrong secret', 'bad_signature' === NoosGuard_Webhook_Signature::verify( $body, $sign( 'other', $body, $now ), $secret, 300, $now ) );
check( 'rejects a changed body', 'bad_signature' === NoosGuard_Webhook_Signature::verify( str_replace( 'released', 'rejected', $body ), $sign( $secret, $body, $now ), $secret, 300, $now ) );
check( 'rejects an old timestamp (replay)', 'stale_signature' === NoosGuard_Webhook_Signature::verify( $body, $sign( $secret, $body, $now - 301 ), $secret, 300, $now ) );
check( 'rejects a future timestamp', 'stale_signature' === NoosGuard_Webhook_Signature::verify( $body, $sign( $secret, $body, $now + 301 ), $secret, 300, $now ) );
check( 'rejects a missing header', 'missing_signature' === NoosGuard_Webhook_Signature::verify( $body, null, $secret, 300, $now ) );
check( 'rejects a malformed header', 'malformed_signature' === NoosGuard_Webhook_Signature::verify( $body, 't=abc,v1=zz', $secret, 300, $now ) );
check( 'refuses when no secret is configured', 'not_configured' === NoosGuard_Webhook_Signature::verify( $body, $sign( '', $body, $now ), '', 300, $now ) );
check( 'accepts upper-case hex', is_array( NoosGuard_Webhook_Signature::verify( $body, 't=' . $now . ',v1=' . strtoupper( hash_hmac( 'sha256', $now . '.' . $body, $secret ) ), $secret, 300, $now ) ) );
check( 'accepts either signature during a rotation', is_array( NoosGuard_Webhook_Signature::verify( $body, $sign( 'new-secret', $body, $now ) . ',v1=' . hash_hmac( 'sha256', $now . '.' . $body, $secret ), $secret, 300, $now ) ) );

exit( $failures ? 1 : 0 );
