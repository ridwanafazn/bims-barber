import { describe, expect, it } from 'vitest';
import { extractInboundMessages } from '@/lib/wa/normalize';

const envelope = {
  object: 'whatsapp_business_account',
  entry: [
    {
      id: 'waba-1',
      changes: [
        {
          field: 'messages',
          value: {
            messaging_product: 'whatsapp',
            metadata: {
              display_phone_number: '628111222333',
              phone_number_id: 'phone-1',
            },
            contacts: [{ profile: { name: 'Rian' }, wa_id: '628999888777' }],
            messages: [
              {
                from: '628999888777',
                id: 'wamid.001',
                timestamp: '1763635200',
                type: 'text',
                text: { body: 'punten a alin libur leres?' },
              },
            ],
            statuses: [{ id: 'wamid.out.1', status: 'read' }],
          },
        },
      ],
    },
  ],
};

describe('extractInboundMessages', () => {
  it('mengambil pesan teks, profil, dan metadata', () => {
    const result = extractInboundMessages(envelope);

    expect(result.statusCount).toBe(1);
    expect(result.phoneNumberId).toBe('phone-1');
    expect(result.messages).toHaveLength(1);

    const [message] = result.messages;
    expect(message.waMessageId).toBe('wamid.001');
    expect(message.from).toBe('628999888777');
    expect(message.profileName).toBe('Rian');
    expect(message.text).toBe('punten a alin libur leres?');
    expect(message.type).toBe('text');
    expect(message.timestamp).toBe('2025-11-20T10:40:00.000Z');
  });

  it('mendukung balasan tombol interaktif', () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    from: '628999888777',
                    id: 'wamid.002',
                    timestamp: '1763635201',
                    type: 'interactive',
                    interactive: {
                      button_reply: { id: 'ya', title: 'YA' },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const result = extractInboundMessages(payload);
    expect(result.messages[0].text).toBe('YA');
  });

  it('mengabaikan payload yang tidak valid tanpa melempar', () => {
    expect(extractInboundMessages(null).messages).toHaveLength(0);
    expect(extractInboundMessages({ entry: 'salah' }).messages).toHaveLength(0);
    expect(extractInboundMessages({}).messages).toHaveLength(0);
  });

  it('melewati pesan tanpa id atau pengirim', () => {
    const result = extractInboundMessages({
      entry: [{ changes: [{ value: { messages: [{ type: 'text' }] } }] }],
    });
    expect(result.messages).toHaveLength(0);
  });
});
