export function ChatArtifact({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <figure
      className={`chat-artifact ${compact ? 'is-compact' : ''}`}
      aria-label="Contoh bukti booking di WhatsApp"
    >
      <div className="chat-head">
        <span className="chat-avatar" aria-hidden="true">
          B
        </span>
        <div className="chat-id">
          <strong>BIMS Barber</strong>
          <small>Bukti booking</small>
        </div>
        <span className="chat-channel">WhatsApp</span>
      </div>

      <div className="chat-body">
        <p className="chat-slip chat-out">
          Halo, booking BIMS kamu tercatat ✅
        </p>

        <div className="booking-ticket">
          <div className="ticket-head">
            <span>Booking</span>
            <span className="ticket-status">Terkonfirmasi</span>
          </div>
          <strong className="ticket-title">Cukur Saja</strong>
          <dl className="ticket-rows">
            <div>
              <dt>Barber</dt>
              <dd>Alin</dd>
            </div>
            <div>
              <dt>Waktu</dt>
              <dd>Jumat, 21 Nov · 16:00</dd>
            </div>
          </dl>
          <span className="ticket-code">Kode booking dikirim di sini</span>
        </div>
      </div>

      <figcaption className="chat-note">Contoh bukti di WhatsApp</figcaption>
    </figure>
  );
}
