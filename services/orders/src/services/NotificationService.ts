import { logger } from '../config/logger';
import nodemailer from 'nodemailer';
import twilio from 'twilio';
import { Order, OrderStatus } from '../models/Order';
import { Quote, QuoteStatus } from '../models/Quote';
import { RFQ } from '../models/Quote';
import { Payment, PaymentStatus } from '../models/Payment';
import { Invoice } from '../models/Invoice';
import { RefundRequest } from '../models/Payment';
import { getConfig } from '../config/config';

const config = getConfig();

interface NotificationData {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  template?: string;
  data?: Record<string, any>;
}

interface SMSData {
  to: string;
  body: string;
}

export class NotificationService {
  private emailTransporter: nodemailer.Transporter;
  private twilioClient: twilio.Twilio;

  constructor() {
    // Initialize email transporter
    this.emailTransporter = nodemailer.createTransporter({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.secure,
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
    });

    // Initialize Twilio client
    this.twilioClient = twilio(config.sms.accountSid, config.sms.authToken);
  }

  async sendEmail(notificationData: NotificationData): Promise<void> {
    try {
      const mailOptions = {
        from: config.email.from,
        to: notificationData.to,
        subject: notificationData.subject,
        text: notificationData.text,
        html: notificationData.html,
      };

      const info = await this.emailTransporter.sendMail(mailOptions);

      logger.info('Email sent successfully', {
        to: notificationData.to,
        subject: notificationData.subject,
        messageId: info.messageId,
      });

    } catch (error) {
      logger.error('Error sending email', {
        error: error.message,
        to: notificationData.to,
        subject: notificationData.subject,
      });
      throw error;
    }
  }

  async sendSMS(smsData: SMSData): Promise<void> {
    try {
      const message = await this.twilioClient.messages.create({
        body: smsData.body,
        from: config.sms.phoneNumber,
        to: smsData.to,
      });

      logger.info('SMS sent successfully', {
        to: smsData.to,
        body: smsData.body,
        messageSid: message.sid,
      });

    } catch (error) {
      logger.error('Error sending SMS', {
        error: error.message,
        to: smsData.to,
        body: smsData.body,
      });
      throw error;
    }
  }

  async sendOrderConfirmation(order: Order): Promise<void> {
    const userEmail = await this.getUserEmail(order.userId, order.guestEmail);
    if (!userEmail) return;

    const subject = `Order Confirmation - ${order.orderNumber}`;
    const html = this.generateOrderConfirmationHTML(order);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });

    // Send SMS if phone number is available
    const userPhone = await this.getUserPhone(order.userId);
    if (userPhone) {
      await this.sendSMS({
        to: userPhone,
        body: `Your order ${order.orderNumber} has been confirmed. Total: ${order.currency} ${order.totalAmount}`,
      });
    }
  }

  async sendOrderStatusUpdate(
    order: Order,
    status: OrderStatus,
    reason?: string
  ): Promise<void> {
    const userEmail = await this.getUserEmail(order.userId, order.guestEmail);
    if (!userEmail) return;

    const subject = `Order Status Update - ${order.orderNumber}`;
    const html = this.generateOrderStatusUpdateHTML(order, status, reason);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });

    // Send SMS for critical status updates
    if (['shipped', 'delivered', 'cancelled'].includes(status)) {
      const userPhone = await this.getUserPhone(order.userId);
      if (userPhone) {
        await this.sendSMS({
          to: userPhone,
          body: `Your order ${order.orderNumber} is now ${status.replace('_', ' ')}`,
        });
      }
    }
  }

  async sendShipmentNotification(
    order: Order,
    carrier: string,
    trackingNumber: string
  ): Promise<void> {
    const userEmail = await this.getUserEmail(order.userId, order.guestEmail);
    if (!userEmail) return;

    const subject = `Your Order Has Been Shipped - ${order.orderNumber}`;
    const html = this.generateShipmentNotificationHTML(order, carrier, trackingNumber);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });

    // Send SMS
    const userPhone = await this.getUserPhone(order.userId);
    if (userPhone) {
      await this.sendSMS({
        to: userPhone,
        body: `Your order ${order.orderNumber} has been shipped via ${carrier}. Tracking: ${trackingNumber}`,
      });
    }
  }

  async sendDeliveryNotification(order: Order, deliveredAt: Date): Promise<void> {
    const userEmail = await this.getUserEmail(order.userId, order.guestEmail);
    if (!userEmail) return;

    const subject = `Your Order Has Been Delivered - ${order.orderNumber}`;
    const html = this.generateDeliveryNotificationHTML(order, deliveredAt);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });

    // Send SMS
    const userPhone = await this.getUserPhone(order.userId);
    if (userPhone) {
      await this.sendSMS({
        to: userPhone,
        body: `Your order ${order.orderNumber} has been delivered. Thank you for your business!`,
      });
    }
  }

  async sendOrderCancellationNotification(order: Order, reason: string): Promise<void> {
    const userEmail = await this.getUserEmail(order.userId, order.guestEmail);
    if (!userEmail) return;

    const subject = `Order Cancelled - ${order.orderNumber}`;
    const html = this.generateOrderCancellationHTML(order, reason);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });

    // Send SMS
    const userPhone = await this.getUserPhone(order.userId);
    if (userPhone) {
      await this.sendSMS({
        to: userPhone,
        body: `Your order ${order.orderNumber} has been cancelled. Reason: ${reason}`,
      });
    }
  }

  async sendQuoteNotification(quote: Quote): Promise<void> {
    const userEmail = await this.getUserEmail(quote.userId, quote.guestEmail);
    if (!userEmail) return;

    const subject = `New Quote Available - ${quote.quoteNumber}`;
    const html = this.generateQuoteNotificationHTML(quote);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  async sendRFQResponseNotification(quote: Quote): Promise<void> {
    if (!quote.rfqId) return;

    const rfq = await this.getRFQ(quote.rfqId);
    if (!rfq) return;

    const userEmail = await this.getUserEmail(rfq.userId, rfq.guestEmail);
    if (!userEmail) return;

    const subject = `New Quote Response - ${quote.quoteNumber}`;
    const html = this.generateRFQResponseNotificationHTML(quote, rfq);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  async sendQuoteStatusUpdate(
    quote: Quote,
    status: QuoteStatus,
    notes?: string
  ): Promise<void> {
    const userEmail = await this.getUserEmail(quote.userId, quote.guestEmail);
    if (!userEmail) return;

    const subject = `Quote Status Update - ${quote.quoteNumber}`;
    const html = this.generateQuoteStatusUpdateHTML(quote, status, notes);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  async sendPaymentConfirmation(
    payment: Payment,
    gatewayResult?: any
  ): Promise<void> {
    // Get user email from order or invoice
    let userEmail: string | undefined;
    let orderNumber: string | undefined;

    if (payment.orderId) {
      const order = await this.getOrder(payment.orderId);
      userEmail = await this.getUserEmail(order?.userId, order?.guestEmail);
      orderNumber = order?.orderNumber;
    } else if (payment.invoiceId) {
      const invoice = await this.getInvoice(payment.invoiceId);
      userEmail = await this.getUserEmail(invoice?.userId, invoice?.guestEmail);
      orderNumber = invoice?.invoiceNumber;
    }

    if (!userEmail) return;

    const subject = `Payment Confirmation - ${orderNumber || payment.paymentReference}`;
    const html = this.generatePaymentConfirmationHTML(payment, gatewayResult);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  async sendRefundConfirmation(
    payment: Payment,
    refundData: RefundRequest,
    gatewayResult?: any
  ): Promise<void> {
    const userEmail = await this.getUserEmailFromPayment(payment);
    if (!userEmail) return;

    const subject = `Refund Processed - ${payment.paymentReference}`;
    const html = this.generateRefundConfirmationHTML(payment, refundData, gatewayResult);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  async sendInvoiceNotification(invoice: Invoice): Promise<void> {
    const userEmail = await this.getUserEmail(invoice.userId, invoice.guestEmail);
    if (!userEmail) return;

    const subject = `New Invoice - ${invoice.invoiceNumber}`;
    const html = this.generateInvoiceNotificationHTML(invoice);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  async sendInvoiceReminder(invoice: Invoice, daysOverdue: number): Promise<void> {
    const userEmail = await this.getUserEmail(invoice.userId, invoice.guestEmail);
    if (!userEmail) return;

    const subject = `Invoice Reminder - ${invoice.invoiceNumber}`;
    const html = this.generateInvoiceReminderHTML(invoice, daysOverdue);

    await this.sendEmail({
      to: userEmail,
      subject,
      html,
    });
  }

  // Private helper methods
  private async getUserEmail(userId?: string, guestEmail?: string): Promise<string | undefined> {
    if (guestEmail) return guestEmail;
    if (!userId) return undefined;

    try {
      // Call auth service to get user email
      const response = await axios.get(`${config.services.auth}/api/users/${userId}`, {
        timeout: 5000,
      });
      return response.data.data?.email;
    } catch (error) {
      logger.error('Error fetching user email', { userId, error: error.message });
      return undefined;
    }
  }

  private async getUserPhone(userId?: string): Promise<string | undefined> {
    if (!userId) return undefined;

    try {
      // Call auth service to get user phone
      const response = await axios.get(`${config.services.auth}/api/users/${userId}`, {
        timeout: 5000,
      });
      return response.data.data?.phone;
    } catch (error) {
      logger.error('Error fetching user phone', { userId, error: error.message });
      return undefined;
    }
  }

  private async getUserEmailFromPayment(payment: Payment): Promise<string | undefined> {
    // Try to get user email from order or invoice associated with payment
    if (payment.orderId) {
      const order = await this.getOrder(payment.orderId);
      return await this.getUserEmail(order?.userId, order?.guestEmail);
    } else if (payment.invoiceId) {
      const invoice = await this.getInvoice(payment.invoiceId);
      return await this.getUserEmail(invoice?.userId, invoice?.guestEmail);
    }
    return undefined;
  }

  private async getOrder(orderId: string): Promise<any> {
    try {
      // This would call the order service
      const response = await axios.get(`${config.services.auth}/api/orders/${orderId}`, {
        timeout: 5000,
      });
      return response.data.data;
    } catch (error) {
      return null;
    }
  }

  private async getInvoice(invoiceId: string): Promise<any> {
    try {
      // This would call the invoice service
      const response = await axios.get(`${config.services.auth}/api/invoices/${invoiceId}`, {
        timeout: 5000,
      });
      return response.data.data;
    } catch (error) {
      return null;
    }
  }

  private async getRFQ(rfqId: string): Promise<any> {
    try {
      // This would call the quote service
      const response = await axios.get(`${config.services.auth}/api/rfqs/${rfqId}`, {
        timeout: 5000,
      });
      return response.data.data;
    } catch (error) {
      return null;
    }
  }

  // HTML template generators
  private generateOrderConfirmationHTML(order: Order): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">Order Confirmation</h2>
        <p>Thank you for your order!</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Order Details</h3>
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Date:</strong> ${order.createdAt.toLocaleDateString()}</p>
          <p><strong>Status:</strong> ${order.status}</p>
          <p><strong>Total Amount:</strong> ${order.currency} ${order.totalAmount.toFixed(2)}</p>
        </div>

        <p>You will receive notifications as your order progresses.</p>
        <p>Thank you for choosing GarHub!</p>
      </div>
    `;
  }

  private generateOrderStatusUpdateHTML(
    order: Order,
    status: OrderStatus,
    reason?: string
  ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">Order Status Update</h2>
        <p>Your order status has been updated.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Order Details</h3>
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>New Status:</strong> ${status.replace('_', ' ')}</p>
          ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
        </div>

        <p>You can track your order status in your account dashboard.</p>
      </div>
    `;
  }

  private generateShipmentNotificationHTML(
    order: Order,
    carrier: string,
    trackingNumber: string
  ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #27ae60;">Your Order Has Been Shipped!</h2>
        <p>Great news! Your order is on its way.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Shipping Details</h3>
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Carrier:</strong> ${carrier}</p>
          <p><strong>Tracking Number:</strong> ${trackingNumber}</p>
          <p><strong>Estimated Delivery:</strong> ${new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toLocaleDateString()}</p>
        </div>

        <p>You can track your package using the tracking number above.</p>
      </div>
    `;
  }

  private generateDeliveryNotificationHTML(order: Order, deliveredAt: Date): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #27ae60;">Your Order Has Been Delivered!</h2>
        <p>Your order has been successfully delivered.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Delivery Details</h3>
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Delivered On:</strong> ${deliveredAt.toLocaleDateString()}</p>
          <p><strong>Total Amount:</strong> ${order.currency} ${order.totalAmount.toFixed(2)}</p>
        </div>

        <p>Thank you for choosing GarHub!</p>
        <p>Please leave a review if you were satisfied with your purchase.</p>
      </div>
    `;
  }

  private generateOrderCancellationHTML(order: Order, reason: string): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #e74c3c;">Order Cancelled</h2>
        <p>Your order has been cancelled.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Cancellation Details</h3>
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Reason:</strong> ${reason}</p>
          <p><strong>Refund Amount:</strong> ${order.currency} ${order.totalAmount.toFixed(2)}</p>
        </div>

        <p>If you didn't request this cancellation, please contact our support team.</p>
      </div>
    `;
  }

  private generateQuoteNotificationHTML(quote: Quote): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">New Quote Available</h2>
        <p>A new quote is ready for your review.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Quote Details</h3>
          <p><strong>Quote Number:</strong> ${quote.quoteNumber}</p>
          <p><strong>Title:</strong> ${quote.title}</p>
          <p><strong>Total Amount:</strong> ${quote.currency} ${quote.totalAmount.toFixed(2)}</p>
          <p><strong>Valid Until:</strong> ${quote.validUntil.toLocaleDateString()}</p>
        </div>

        <p>Log in to your account to review and accept the quote.</p>
      </div>
    `;
  }

  private generateRFQResponseNotificationHTML(quote: Quote, rfq: RFQ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">New Quote Response</h2>
        <p>You have received a new quote response to your RFQ.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Response Details</h3>
          <p><strong>RFQ Number:</strong> ${rfq.rfqNumber}</p>
          <p><strong>Quote Number:</strong> ${quote.quoteNumber}</p>
          <p><strong>Supplier:</strong> ${quote.title}</p>
          <p><strong>Total Amount:</strong> ${quote.currency} ${quote.totalAmount.toFixed(2)}</p>
        </div>

        <p>Log in to your account to compare and select the best quote.</p>
      </div>
    `;
  }

  private generateQuoteStatusUpdateHTML(
    quote: Quote,
    status: QuoteStatus,
    notes?: string
  ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">Quote Status Update</h2>
        <p>Your quote status has been updated.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Quote Details</h3>
          <p><strong>Quote Number:</strong> ${quote.quoteNumber}</p>
          <p><strong>New Status:</strong> ${status.replace('_', ' ')}</p>
          ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
        </div>
      </div>
    `;
  }

  private generatePaymentConfirmationHTML(
    payment: Payment,
    gatewayResult?: any
  ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #27ae60;">Payment Confirmed</h2>
        <p>Your payment has been processed successfully.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Payment Details</h3>
          <p><strong>Payment Reference:</strong> ${payment.paymentReference}</p>
          <p><strong>Amount:</strong> ${payment.currency} ${payment.amount.toFixed(2)}</p>
          <p><strong>Payment Method:</strong> ${payment.paymentMethod}</p>
          <p><strong>Status:</strong> ${payment.status}</p>
        </div>

        <p>Thank you for your payment!</p>
      </div>
    `;
  }

  private generateRefundConfirmationHTML(
    payment: Payment,
    refundData: RefundRequest,
    gatewayResult?: any
  ): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #27ae60;">Refund Processed</h2>
        <p>Your refund has been processed successfully.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Refund Details</h3>
          <p><strong>Payment Reference:</strong> ${payment.paymentReference}</p>
          <p><strong>Refund Amount:</strong> ${payment.currency} ${refundData.amount?.toFixed(2) || 'Full'}</p>
          <p><strong>Reason:</strong> ${refundData.reason}</p>
        </div>

        <p>The refund should appear in your account within 5-7 business days.</p>
      </div>
    `;
  }

  private generateInvoiceNotificationHTML(invoice: Invoice): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2c3e50;">New Invoice Available</h2>
        <p>A new invoice has been generated for your order.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Invoice Details</h3>
          <p><strong>Invoice Number:</strong> ${invoice.invoiceNumber}</p>
          <p><strong>Amount Due:</strong> ${invoice.currency} ${invoice.dueAmount.toFixed(2)}</p>
          <p><strong>Due Date:</strong> ${invoice.dueDate?.toLocaleDateString() || 'N/A'}</p>
          <p><strong>Status:</strong> ${invoice.status}</p>
        </div>

        <p>Please log in to your account to view and pay the invoice.</p>
      </div>
    `;
  }

  private generateInvoiceReminderHTML(invoice: Invoice, daysOverdue: number): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #e74c3c;">Invoice Overdue Reminder</h2>
        <p>This is a reminder that your invoice is overdue.</p>

        <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h3>Invoice Details</h3>
          <p><strong>Invoice Number:</strong> ${invoice.invoiceNumber}</p>
          <p><strong>Amount Due:</strong> ${invoice.currency} ${invoice.dueAmount.toFixed(2)}</p>
          <p><strong>Days Overdue:</strong> ${daysOverdue}</p>
          <p><strong>Due Date:</strong> ${invoice.dueDate?.toLocaleDateString()}</p>
        </div>

        <p>Please make your payment as soon as possible to avoid any service interruptions.</p>
      </div>
    `;
  }
}