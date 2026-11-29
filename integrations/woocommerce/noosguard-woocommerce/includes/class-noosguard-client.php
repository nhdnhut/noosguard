<?php
/**
 * Minimal NoosGuard /v1 client over the WordPress HTTP API.
 * Retries network errors, 429 and 5xx with the same Idempotency-Key.
 *
 * @package NoosGuard
 */

defined( 'ABSPATH' ) || exit;

final class NoosGuard_Exception extends Exception {
	/** HTTP status (0 when NoosGuard could not be reached). @var int */
	public int $status;
	/** NoosGuard error code. @var string */
	public string $ng_code;

	public function __construct( int $status, string $code, string $message ) {
		parent::__construct( $message );
		$this->status  = $status;
		$this->ng_code = $code;
	}

	/** True when NoosGuard itself was unavailable (the fail mode decides). */
	public function unavailable(): bool {
		return 0 === $this->status || $this->status >= 500 || 429 === $this->status;
	}
}

final class NoosGuard_Client {

	private string $base;
	private string $key;

	public function __construct( string $base, string $key ) {
		$this->base = rtrim( $base, '/' );
		$this->key  = $key;
	}

	public static function from_settings(): self {
		return new self( NoosGuard_Settings::get( 'api_base' ), NoosGuard_Settings::get( 'secret_key' ) );
	}

	/**
	 * @param string      $method          GET or POST.
	 * @param string      $path            Path under /v1.
	 * @param array|null  $body            JSON body.
	 * @param string|null $idempotency_key Stable key for writes.
	 * @return array
	 * @throws NoosGuard_Exception When NoosGuard refuses or cannot be reached.
	 */
	public function request( string $method, string $path, ?array $body = null, ?string $idempotency_key = null ): array {
		if ( '' === $this->key ) {
			throw new NoosGuard_Exception( 0, 'not_configured', 'NoosGuard secret key is not set.' );
		}
		$headers = array(
			'Authorization' => 'Bearer ' . $this->key,
			'Content-Type'  => 'application/json',
			'User-Agent'    => 'noosguard-woocommerce/' . NOOSGUARD_WC_VERSION,
		);
		if ( 'POST' === $method ) {
			$headers['Idempotency-Key'] = $idempotency_key ?? wp_generate_uuid4();
		}
		$last = null;
		for ( $attempt = 0; $attempt <= 2; $attempt++ ) {
			if ( $attempt > 0 ) {
				usleep( (int) min( 2000, 250 * ( 2 ** ( $attempt - 1 ) ) ) * 1000 );
			}
			$res = wp_remote_request(
				$this->base . '/v1' . $path,
				array(
					'method'      => $method,
					'headers'     => $headers,
					'body'        => null === $body ? null : wp_json_encode( $body ),
					'timeout'     => 8,
					'redirection' => 0,
				)
			);
			if ( is_wp_error( $res ) ) {
				$last = new NoosGuard_Exception( 0, 'unreachable', 'NoosGuard unreachable: ' . $res->get_error_message() );
				continue;
			}
			$status = (int) wp_remote_retrieve_response_code( $res );
			$data   = json_decode( (string) wp_remote_retrieve_body( $res ), true );
			$data   = is_array( $data ) ? $data : array();
			if ( $status >= 200 && $status < 300 ) {
				return $data;
			}
			$last = new NoosGuard_Exception( $status, (string) ( $data['error']['code'] ?? 'error' ), (string) ( $data['error']['message'] ?? 'HTTP ' . $status ) );
			if ( 429 !== $status && $status < 500 ) {
				throw $last;
			}
		}
		throw $last;
	}

	/** Creates the session and shapes it for noosguard.js (same as @noosguard/node checkout.start). */
	public function checkout_start( array $input ): array {
		$out    = $this->request( 'POST', '/sessions', $input, 'create:' . $input['orderRef'] . ':' . $input['amountCents'] );
		$s      = $out['session'] ?? array();
		$noosid = $out['noosid'] ?? array( 'linked' => false );
		$linked = ! empty( $noosid['linked'] );
		return array(
			'sessionId' => $s['id'] ?? '',
			'next'      => ( 'DENY' === ( $s['verdict'] ?? null ) ) ? 'deny' : ( $linked ? 'noosid' : 'sign' ),
			'canonical' => $s['canonical'] ?? null,
			'device'    => $out['device'] ?? null,
			'noosid'    => $noosid,
			'reasons'   => $s['reasons'] ?? array(),
		);
	}

	public function session( string $id ): array {
		return $this->request( 'GET', '/sessions/' . rawurlencode( $id ) );
	}

	public function enroll( string $customer_ref, array $public_jwk, string $user_agent = '' ): array {
		return $this->request( 'POST', '/devices/enroll', array( 'customerRef' => $customer_ref, 'publicJwk' => $public_jwk, 'userAgent' => substr( $user_agent, 0, 300 ) ) );
	}

	public function decide( string $id, string $action, string $signature ): array {
		return $this->request( 'POST', '/sessions/' . rawurlencode( $id ) . '/decide', array( 'action' => $action, 'signature' => $signature ), 'decide:' . $id . ':' . $action );
	}

	public function attach_payment( string $id, string $payment_ref ): array {
		return $this->request( 'POST', '/sessions/' . rawurlencode( $id ) . '/payment', array( 'paymentRef' => $payment_ref ), 'payment:' . $id . ':' . $payment_ref );
	}

	public function protection(): array {
		return $this->request( 'GET', '/protection' );
	}
}
