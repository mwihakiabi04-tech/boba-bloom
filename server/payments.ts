import crypto from 'node:crypto';
import { db } from './db.ts';

export function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()+]/g, '');
  if (/^254(7|1)\d{8}$/.test(digits)) return digits;
  if (/^0(7|1)\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^(7|1)\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

export function isMpesaLiveConfigured(): boolean {
  return Boolean(
    process.env.MPESA_CONSUMER_KEY?.trim() &&
      process.env.MPESA_CONSUMER_SECRET?.trim() &&
      process.env.MPESA_SHORTCODE?.trim() &&
      process.env.MPESA_PASSKEY?.trim() &&
      process.env.MPESA_CALLBACK_URL?.trim()
  );
}

export function isCardLiveConfigured(): boolean {
  return Boolean(
    process.env.FLUTTERWAVE_SECRET_KEY?.trim() ||
      (process.env.PESAPAL_CONSUMER_KEY?.trim() && process.env.PESAPAL_CONSUMER_SECRET?.trim())
  );
}

function getDarajaBaseUrl(): string {
  return process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

function formatDarajaTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

async function getDarajaAccessToken(): Promise<string> {
  const key = process.env.MPESA_CONSUMER_KEY!.trim();
  const secret = process.env.MPESA_CONSUMER_SECRET!.trim();
  const auth = Buffer.from(`${key}:${secret}`).toString('base64');
  const res = await fetch(`${getDarajaBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  if (!res.ok) throw new Error(`Daraja OAuth failed (${res.status})`);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('Daraja OAuth missing token');
  return data.access_token;
}

export interface StkInitiationResult {
  isSandbox: boolean;
  merchantRequestId: string;
  checkoutRequestId: string;
  customerMessage: string;
}

export async function initiateMpesaStkPush(params: {
  orderId: number;
  orderNumber: string;
  phone: string;
  amountKsh: number;
}): Promise<StkInitiationResult> {
  const normalizedPhone = normalizeKenyanPhone(params.phone);
  if (!normalizedPhone) {
    throw new Error('Enter a valid Kenyan M-Pesa phone number (e.g. +254712345678 or 0712345678).');
  }

  if (!isMpesaLiveConfigured()) {
    const merchantRequestId = `BB-MR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const checkoutRequestId = `ws_CO_SANDBOX_${crypto.randomBytes(8).toString('hex')}`;

    db.prepare(`
      INSERT INTO payments (order_id, provider, reference, merchant_request_id, checkout_request_id, phone, amount_ksh, status, is_sandbox)
      VALUES (?, 'mpesa_daraja', ?, ?, ?, ?, ?, 'pending', 1)
    `).run(params.orderId, params.orderNumber, merchantRequestId, checkoutRequestId, normalizedPhone, params.amountKsh);

    db.prepare('UPDATE orders SET checkout_request_id = ? WHERE id = ?').run(checkoutRequestId, params.orderId);

    return {
      isSandbox: true,
      merchantRequestId,
      checkoutRequestId,
      customerMessage: `Sandbox Mode: STK Push prompt prepared for +${normalizedPhone}. Complete the simulated PIN step below to verify callback settlement.`,
    };
  }

  const accessToken = await getDarajaAccessToken();
  const shortcode = process.env.MPESA_SHORTCODE!.trim();
  const passkey = process.env.MPESA_PASSKEY!.trim();
  const timestamp = formatDarajaTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Math.max(1, Math.round(params.amountKsh)),
    PartyA: normalizedPhone,
    PartyB: shortcode,
    PhoneNumber: normalizedPhone,
    CallBackURL: process.env.MPESA_CALLBACK_URL!.trim(),
    AccountReference: params.orderNumber,
    TransactionDesc: `Boba Bloom ${params.orderNumber}`,
  };

  const stkRes = await fetch(`${getDarajaBaseUrl()}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await stkRes.json()) as {
    MerchantRequestID?: string;
    CheckoutRequestID?: string;
    ResponseCode?: string;
    CustomerMessage?: string;
    errorMessage?: string;
  };

  if (!stkRes.ok || data.ResponseCode !== '0' || !data.CheckoutRequestID) {
    throw new Error(data.errorMessage || 'Failed to initiate M-Pesa STK Push.');
  }

  db.prepare(`
    INSERT INTO payments (order_id, provider, reference, merchant_request_id, checkout_request_id, phone, amount_ksh, status, is_sandbox)
    VALUES (?, 'mpesa_daraja', ?, ?, ?, ?, ?, 'pending', 0)
  `).run(
    params.orderId,
    params.orderNumber,
    data.MerchantRequestID || '',
    data.CheckoutRequestID,
    normalizedPhone,
    params.amountKsh
  );

  db.prepare('UPDATE orders SET checkout_request_id = ? WHERE id = ?').run(data.CheckoutRequestID, params.orderId);

  return {
    isSandbox: false,
    merchantRequestId: data.MerchantRequestID || '',
    checkoutRequestId: data.CheckoutRequestID,
    customerMessage: data.CustomerMessage || 'M-Pesa prompt sent to your phone. Enter your PIN to pay.',
  };
}

export interface DarajaCallbackBody {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: {
        Item?: Array<{ Name: string; Value?: string | number }>;
      };
    };
  };
}

export function processMpesaCallback(body: DarajaCallbackBody): {
  processed: boolean;
  status: 'paid' | 'failed';
  receiptNumber?: string;
  message: string;
} {
  const cb = body?.Body?.stkCallback;
  if (!cb || !cb.CheckoutRequestID) {
    throw new Error('Invalid Daraja callback payload.');
  }

  const payment = db
    .prepare('SELECT id, order_id FROM payments WHERE checkout_request_id = ?')
    .get(cb.CheckoutRequestID) as { id: number; order_id: number } | undefined;

  if (!payment) throw new Error('Payment record not found.');

  const rawJson = JSON.stringify(body);
  if (cb.ResultCode === 0) {
    const items = cb.CallbackMetadata?.Item || [];
    const receiptItem = items.find((i) => i.Name === 'MpesaReceiptNumber');
    const receipt = receiptItem?.Value ? String(receiptItem.Value) : `BB${Date.now().toString().slice(-6)}`;

    db.exec('BEGIN');
    try {
      db.prepare("UPDATE payments SET status = 'paid', raw_callback_json = ?, updated_at = datetime('now') WHERE id = ?").run(
        rawJson,
        payment.id
      );
      db.prepare("UPDATE orders SET payment_status = 'paid', order_status = 'preparing', mpesa_receipt = ? WHERE id = ?").run(
        receipt,
        payment.order_id
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      processed: true,
      status: 'paid',
      receiptNumber: receipt,
      message: 'M-Pesa payment verified. Your drinks are now being crafted!',
    };
  }

  db.exec('BEGIN');
  try {
    db.prepare("UPDATE payments SET status = 'failed', raw_callback_json = ?, updated_at = datetime('now') WHERE id = ?").run(
      rawJson,
      payment.id
    );
    db.prepare("UPDATE orders SET payment_status = 'failed' WHERE id = ?").run(payment.order_id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    processed: true,
    status: 'failed',
    message: cb.ResultDesc || 'M-Pesa payment cancelled.',
  };
}
