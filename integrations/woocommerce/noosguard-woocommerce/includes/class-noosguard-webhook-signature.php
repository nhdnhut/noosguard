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
		// During a secret rotation NoosGuard sends one v1 per valid secret: any match is enough.
		$ts  = null;
		$v1s = array();
		foreach ( explode( ',', $header ) as $piece ) {
			$i = strpos( $piece, '=' );
			if ( false === $i ) {
				continue;
			}
			$k = trim( substr( $piece, 0, $i ) );
			$v = trim( substr( $piece, $i + 1 ) );
			if ( 't' === $k ) {
				$ts = $v;
			} elseif ( 'v1' === $k && ctype_xdigit( $v ) ) {
				$v1s[] = strtolower( $v );
			}
		}
		if ( null === $ts || ! ctype_digit( $ts ) || ! $v1s ) {
			return 'malformed_signature';
		}
		$t   = (int) $ts;
		$now = $now ?? time();
		if ( abs( $now - $t ) > $tolerance ) {
			return 'stale_signature';
		}
		$expected = hash_hmac( 'sha256', $t . '.' . $raw_body, $secret );
		$match    = false;
		foreach ( $v1s as $sig ) {
			$match = hash_equals( $expected, $sig ) || $match;
		}
		if ( ! $match ) {
			return 'bad_signature';
		}
		$event = json_decode( $raw_body, true );
		if ( ! is_array( $event ) ) {
			return 'bad_body';
		}
		return $event;
	}
}
