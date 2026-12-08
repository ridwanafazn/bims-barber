export type NormalizedInboundMessage = {
  waMessageId: string;
  /** Digit E.164 tanpa plus, mis. 62812... */
  from: string;
  timestamp: string;
  type: string;
  text: string | null;
  profileName: string | null;
  phoneNumberId: string | null;
  displayPhoneNumber: string | null;
};

export type NormalizedWebhook = {
  messages: NormalizedInboundMessage[];
  statusCount: number;
  phoneNumberId: string | null;
};
