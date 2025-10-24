(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-DATA-HASH u101)
(define-constant ERR-INVALID-TRIAL-ID u102)
(define-constant ERR-INVALID-METADATA u103)
(define-constant ERR-INVALID-TIMESTAMP u104)
(define-constant ERR-DATA-ALREADY-EXISTS u105)
(define-constant ERR-DATA-NOT-FOUND u106)
(define-constant ERR-CONSENT-NOT-GRANTED u107)
(define-constant ERR-INVALID-REWARD-AMOUNT u108)
(define-constant ERR-INTEGRITY-VERIFICATION-FAILED u109)
(define-constant ERR-INVALID-SUBMITTER u110)
(define-constant ERR-INVALID-DATA-TYPE u111)
(define-constant ERR-MAX-SUBMISSIONS-EXCEEDED u112)
(define-constant ERR-INVALID-ANONYMIZATION-LEVEL u113)
(define-constant ERR-REWARD-CONTRACT-NOT-SET u114)
(define-constant ERR-CONSENT-CONTRACT-NOT-SET u115)
(define-constant ERR-VERIFIER-CONTRACT-NOT-SET u116)
(define-constant ERR-INVALID-EXPIRY u117)
(define-constant ERR-EXPIRED-DATA u118)
(define-constant ERR-INVALID-STATUS u119)
(define-constant ERR-PAUSED u120)

(define-data-var next-submission-id uint u0)
(define-data-var max-submissions uint u100000)
(define-data-var submission-fee uint u100)
(define-data-var reward-contract (optional principal) none)
(define-data-var consent-contract (optional principal) none)
(define-data-var verifier-contract (optional principal) none)
(define-data-var paused bool false)
(define-data-var base-reward uint u50)

(define-map submissions
  uint
  {
    data-hash: (buff 32),
    trial-id: uint,
    metadata: (string-utf8 256),
    timestamp: uint,
    submitter: principal,
    data-type: (string-ascii 32),
    anonymization-level: uint,
    expiry: uint,
    status: bool
  }
)

(define-map submissions-by-hash
  (buff 32)
  uint
)

(define-map submission-rewards
  uint
  {
    reward-amount: uint,
    rewarded-at: uint,
    recipient: principal
  }
)

(define-read-only (get-submission (id uint))
  (map-get? submissions id)
)

(define-read-only (get-submission-reward (id uint))
  (map-get? submission-rewards id)
)

(define-read-only (is-submission-registered (hash (buff 32)))
  (is-some (map-get? submissions-by-hash hash))
)

(define-private (validate-data-hash (hash (buff 32)))
  (if (is-eq (len hash) u32)
      (ok true)
      (err ERR-INVALID-DATA-HASH))
)

(define-private (validate-trial-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-TRIAL-ID))
)

(define-private (validate-metadata (meta (string-utf8 256)))
  (if (<= (len meta) u256)
      (ok true)
      (err ERR-INVALID-METADATA))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-submitter (sub principal))
  (if (not (is-eq sub tx-sender))
      (ok true)
      (err ERR-INVALID-SUBMITTER))
)

(define-private (validate-data-type (dtype (string-ascii 32)))
  (if (or (is-eq dtype "patient-data") (is-eq dtype "trial-results") (is-eq dtype "adverse-events"))
      (ok true)
      (err ERR-INVALID-DATA-TYPE))
)

(define-private (validate-anonymization-level (level uint))
  (if (and (>= level u1) (<= level u5))
      (ok true)
      (err ERR-INVALID-ANONYMIZATION-LEVEL))
)

(define-private (validate-expiry (exp uint))
  (if (> exp block-height)
      (ok true)
      (err ERR-INVALID-EXPIRY))
)

(define-private (check-consent (sub principal) (trial uint))
  (let ((consent (contract-call? (unwrap! (var-get consent-contract) (err ERR-CONSENT-CONTRACT-NOT-SET)) has-consent sub trial)))
    (unwrap! consent (err ERR-CONSENT-NOT-GRANTED)))
)

(define-private (verify-integrity (hash (buff 32)))
  (let ((verified (contract-call? (unwrap! (var-get verifier-contract) (err ERR-VERIFIER-CONTRACT-NOT-SET)) verify-hash hash)))
    (unwrap! verified (err ERR-INTEGRITY-VERIFICATION-FAILED)))
)

(define-private (issue-reward (id uint) (amount uint) (recip principal))
  (contract-call? (unwrap! (var-get reward-contract) (err ERR-REWARD-CONTRACT-NOT-SET)) transfer amount tx-sender recip)
)

(define-public (set-reward-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender (as-contract tx-sender)) (err ERR-NOT-AUTHORIZED))
    (var-set reward-contract (some contract))
    (ok true)
  )
)

(define-public (set-consent-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender (as-contract tx-sender)) (err ERR-NOT-AUTHORIZED))
    (var-set consent-contract (some contract))
    (ok true)
  )
)

(define-public (set-verifier-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender (as-contract tx-sender)) (err ERR-NOT-AUTHORIZED))
    (var-set verifier-contract (some contract))
    (ok true)
  )
)

(define-public (set-paused (new-paused bool))
  (begin
    (asserts! (is-eq tx-sender (as-contract tx-sender)) (err ERR-NOT-AUTHORIZED))
    (var-set paused new-paused)
    (ok true)
  )
)

(define-public (set-base-reward (new-reward uint))
  (begin
    (asserts! (is-eq tx-sender (as-contract tx-sender)) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-reward u0) (err ERR-INVALID-REWARD-AMOUNT))
    (var-set base-reward new-reward)
    (ok true)
  )
)

(define-public (submit-data
  (data-hash (buff 32))
  (trial-id uint)
  (metadata (string-utf8 256))
  (data-type (string-ascii 32))
  (anonymization-level uint)
  (expiry uint)
)
  (let (
    (next-id (var-get next-submission-id))
    (current-max (var-get max-submissions))
  )
    (asserts! (not (var-get paused)) (err ERR-PAUSED))
    (asserts! (< next-id current-max) (err ERR-MAX-SUBMISSIONS-EXCEEDED))
    (try! (validate-data-hash data-hash))
    (try! (validate-trial-id trial-id))
    (try! (validate-metadata metadata))
    (try! (validate-data-type data-type))
    (try! (validate-anonymization-level anonymization-level))
    (try! (validate-expiry expiry))
    (asserts! (not (is-submission-registered data-hash)) (err ERR-DATA-ALREADY-EXISTS))
    (try! (check-consent tx-sender trial-id))
    (try! (verify-integrity data-hash))
    (try! (stx-transfer? (var-get submission-fee) tx-sender (as-contract tx-sender)))
    (map-set submissions next-id
      {
        data-hash: data-hash,
        trial-id: trial-id,
        metadata: metadata,
        timestamp: block-height,
        submitter: tx-sender,
        data-type: data-type,
        anonymization-level: anonymization-level,
        expiry: expiry,
        status: true
      }
    )
    (map-set submissions-by-hash data-hash next-id)
    (let ((reward-amount (+ (var-get base-reward) (* anonymization-level u10))))
      (try! (issue-reward next-id reward-amount tx-sender))
      (map-set submission-rewards next-id
        {
          reward-amount: reward-amount,
          rewarded-at: block-height,
          recipient: tx-sender
        }
      )
    )
    (var-set next-submission-id (+ next-id u1))
    (print { event: "data-submitted", id: next-id })
    (ok next-id)
  )
)

(define-public (update-submission-status (id uint) (new-status bool))
  (let ((sub (map-get? submissions id)))
    (match sub
      s
      (begin
        (asserts! (is-eq (get submitter s) tx-sender) (err ERR-NOT-AUTHORIZED))
        (asserts! (< block-height (get expiry s)) (err ERR-EXPIRED-DATA))
        (map-set submissions id
          (merge s { status: new-status })
        )
        (print { event: "submission-updated", id: id })
        (ok true)
      )
      (err ERR-DATA-NOT-FOUND)
    )
  )
)

(define-public (get-submission-count)
  (ok (var-get next-submission-id))
)

(define-public (check-data-existence (hash (buff 32)))
  (ok (is-submission-registered hash))
)