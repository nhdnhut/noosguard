<?php
/**
 * NoosGuard webhook signature check. No WordPress dependency, so it can be
 * unit-tested with plain PHP.
 *
 * Header: X-NoosGuard-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || defined( 'NOOSGUARD_TESTING' ) || exit;

final class NoosGuard_Webhook_Signature {

	/**
	 * Returns the decoded event, or a string error code when the signature is not valid.
	 *
	 * @param string      $raw_body  Exact request body as received.
	 * @param string|null $header    The X-NoosGuard-Signature header.
	 * @param string      $secret    The webhook signing secret from the NoosGuard dashboard.
	 * @param int         $tolerance Seconds a signature stays valid (replay window).
	 * @param int|null    $now       Current unix time (tests).
	 * @return array|string
	 */
	public static function verify( string $raw_body, ?string $header, string $secret, int $tolerance = 300, ?int $now = null ) {
		if ( '' === $secret ) {
			return 'not_configured';
		}
		if ( null === $header || '' === $header ) {
			return 'missing_signature';
		}
		$parts = array();
		foreach ( explode( ',', $header ) as $piece ) {
			$i = strpos( $piece, '=' );
			if ( false === $i ) {
				continue;
			}
			$parts[ trim( substr( $piece, 0, $i ) ) ] = trim( substr( $piece, $i + 1 ) );
		}
		if ( ! isset( $parts['t'], $parts['v1'] ) || ! ctype_digit( $parts['t'] ) || ! ctype_xdigit( $parts['v1'] ) ) {
			return 'malformed_signature';
		}
		$t   = (int) $parts['t'];
		$now = $now ?? time();
		if ( abs( $now - $t ) > $tolerance ) {
			return 'stale_signature';
		}
		$expected = hash_hmac( 'sha256', $t . '.' . $raw_body, $secret );
		if ( ! hash_equals( $expected, strtolower( $parts['v1'] ) ) ) {
			return 'bad_signature';
		}
		$event = json_decode( $raw_body, true );
		if ( ! is_array( $event ) ) {
			return 'bad_body';
		}
		return $event;
	}
}
