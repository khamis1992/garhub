import { InvoiceModel, Invoice, CreateInvoiceRequest, InvoiceType } from '../models/Invoice';
import { NotificationService } from './NotificationService';
import { PaymentService } from './PaymentService';
import { OrderModel } from '../models/Order';
import { logger } from '../config/logger';
import { EventEmitter } from 'events';

export interface InvoiceProcessingOptions {
  sendNotifications?: boolean;
  attachPDF?: boolean;
  calculateTax?: boolean;
}

export class InvoiceService extends EventEmitter {
  constructor(
    private invoiceModel: InvoiceModel,
    private notificationService: NotificationService,
    private paymentService: PaymentService,
    private orderModel: OrderModel
  ) {
    super();
  }

  async createInvoice(
    data: CreateInvoiceRequest,
    options: InvoiceProcessingOptions = {}
  ): Promise<Invoice> {
    const {
      sendNotifications = true,
      attachPDF = false,
      calculateTax = true
    } = options;

    try {
      logger.info('Creating invoice', {
        orderId: data.orderId,
        userId: data.userId,
        type: data.type,
        itemCount: data.items.length
      });

      // Calculate tax if required
      if (calculateTax) {
        data = await this.calculateTaxForInvoice(data);
      }

      const invoice = await this.invoiceModel.createInvoice(data);

      // Generate PDF if required
      if (attachPDF) {
        const pdfBuffer = await this.generateInvoicePDF(invoice);
        // Store PDF or attach to notification
      }

      // Send notifications if required
      if (sendNotifications) {
        await this.notificationService.sendInvoiceNotification(invoice);
      }

      // Emit invoice created event
      this.emit('invoice-created', { invoice, options });

      logger.info('Invoice created successfully', {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber
      });

      return invoice;

    } catch (error) {
      logger.error('Error creating invoice', { error: error.message, data });
      this.emit('invoice-creation-failed', { data, error });
      throw error;
    }
  }

  async getInvoiceById(invoiceId: string, userId?: string): Promise<Invoice | null> {
    const invoice = await this.invoiceModel.getInvoiceById(invoiceId, userId);

    // Check if invoice is overdue and update status
    if (invoice && invoice.status === 'sent' && invoice.dueDate && new Date() > invoice.dueDate) {
      await this.invoiceModel.updateInvoiceStatus(
        invoice.id,
        'overdue',
        'Invoice automatically marked as overdue'
      );
      invoice.status = 'overdue';
    }

    return invoice;
  }

  async getInvoicesByUser(
    userId: string,
    options: {
      status?: string;
      type?: string;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ invoices: Invoice[]; total: number }> {
    return this.invoiceModel.getInvoicesByUser(userId, options);
  }

  async getInvoicesByOrder(orderId: string): Promise<Invoice[]> {
    return this.invoiceModel.getInvoicesByOrder(orderId);
  }

  async updateInvoiceStatus(
    invoiceId: string,
    status: string,
    notes?: string
  ): Promise<void> {
    await this.invoiceModel.updateInvoiceStatus(invoiceId, status as any, notes);

    const invoice = await this.invoiceModel.getInvoiceById(invoiceId);
    if (invoice) {
      this.emit('invoice-status-updated', { invoice, status, notes });

      // Send notification for status changes
      if (['overdue', 'cancelled'].includes(status)) {
        await this.notificationService.sendInvoiceReminder(invoice, status === 'overdue' ? 0 : 0);
      }
    }
  }

  async applyPaymentToInvoice(
    invoiceId: string,
    paymentReference: string,
    amount?: number
  ): Promise<void> {
    try {
      logger.info('Applying payment to invoice', {
        invoiceId,
        paymentReference,
        amount
      });

      // Get payment details
      const payment = await this.paymentService.getPaymentByReference(paymentReference);
      if (!payment) {
        throw new Error('Payment not found');
      }

      const paymentAmount = amount || payment.amount;

      // Apply payment to invoice
      await this.invoiceModel.applyPayment(
        invoiceId,
        payment.id,
        paymentAmount,
        paymentReference
      );

      // Get updated invoice
      const invoice = await this.invoiceModel.getInvoiceById(invoiceId);
      if (invoice) {
        this.emit('payment-applied-to-invoice', { invoice, payment });

        // Send notification if fully paid
        if (invoice.status === 'paid') {
          await this.notificationService.sendInvoiceNotification(invoice);
        }
      }

    } catch (error) {
      logger.error('Error applying payment to invoice', { error: error.message, invoiceId, paymentReference });
      throw error;
    }
  }

  async generateProformaInvoice(orderId: string): Promise<Invoice> {
    try {
      logger.info('Generating proforma invoice', { orderId });

      const invoice = await this.invoiceModel.generateProformaInvoice(orderId);

      // Send notification
      await this.notificationService.sendInvoiceNotification(invoice);

      this.emit('proforma-invoice-generated', { invoice, orderId });

      return invoice;

    } catch (error) {
      logger.error('Error generating proforma invoice', { error: error.message, orderId });
      throw error;
    }
  }

  async generateInvoicePDF(invoice: Invoice): Promise<Buffer> {
    try {
      // This would use a PDF generation library like puppeteer or pdfkit
      logger.info('Generating invoice PDF', { invoiceId: invoice.id });

      // Placeholder implementation
      const pdfContent = this.generateInvoiceHTML(invoice);

      // In real implementation, convert HTML to PDF
      return Buffer.from(pdfContent);

    } catch (error) {
      logger.error('Error generating invoice PDF', { error: error.message, invoiceId: invoice.id });
      throw error;
    }
  }

  async getOverdueInvoices(daysPastDue: number = 30): Promise<Invoice[]> {
    return this.invoiceModel.getOverdueInvoices(daysPastDue);
  }

  async sendPaymentReminders(): Promise<void> {
    try {
      logger.info('Sending payment reminders for overdue invoices');

      const overdueInvoices = await this.getOverdueInvoices();

      for (const invoice of overdueInvoices) {
        const daysOverdue = Math.floor((Date.now() - invoice.dueDate!.getTime()) / (1000 * 60 * 60 * 24));

        // Send reminder based on days overdue
        if (daysOverdue === 7 || daysOverdue === 14 || daysOverdue === 30) {
          await this.notificationService.sendInvoiceReminder(invoice, daysOverdue);
        }
      }

      logger.info('Payment reminders sent', { count: overdueInvoices.length });

    } catch (error) {
      logger.error('Error sending payment reminders', { error: error.message });
    }
  }

  async getInvoiceAnalytics(
    userId?: string,
    options: {
      startDate: Date;
      endDate: Date;
    }
  ): Promise<{
    totalInvoices: number;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    overdueAmount: number;
    averageInvoiceValue: number;
    paymentTimeliness: Record<string, number>;
    revenueByMonth: Array<{ month: string; revenue: number }>;
  }> {
    const { startDate, endDate } = options;

    // This would require more complex queries - simplified for now
    const invoiceStats = userId
      ? await this.invoiceModel.getInvoicesByUser(userId, { startDate, endDate, limit: 10000 })
      : { invoices: [], total: 0 };

    const invoices = invoiceStats.invoices;

    const totalAmount = invoices.reduce((sum, invoice) => sum + invoice.totalAmount, 0);
    const paidAmount = invoices.reduce((sum, invoice) => sum + invoice.paidAmount, 0);
    const outstandingAmount = totalAmount - paidAmount;
    const overdueAmount = invoices
      .filter(invoice => invoice.status === 'overdue')
      .reduce((sum, invoice) => sum + invoice.dueAmount, 0);

    return {
      totalInvoices: invoices.length,
      totalAmount,
      paidAmount,
      outstandingAmount,
      overdueAmount,
      averageInvoiceValue: invoices.length > 0 ? totalAmount / invoices.length : 0,
      paymentTimeliness: {}, // Would require calculating payment delays
      revenueByMonth: [] // Would require grouping by month
    };
  }

  async createCreditNote(
    originalInvoiceId: string,
    reason: string,
    items?: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
    }>
  ): Promise<Invoice> {
    try {
      const originalInvoice = await this.invoiceModel.getInvoiceById(originalInvoiceId);
      if (!originalInvoice) {
        throw new Error('Original invoice not found');
      }

      logger.info('Creating credit note', {
        originalInvoiceId,
        reason,
        originalInvoiceNumber: originalInvoice.invoiceNumber
      });

      // Create credit note items
      const creditNoteItems = items || await this.invoiceModel.getInvoiceItems(originalInvoiceId);

      const creditNoteData: CreateInvoiceRequest = {
        userId: originalInvoice.userId,
        tenantId: originalInvoice.tenantId,
        guestEmail: originalInvoice.guestEmail,
        type: 'credit_note',
        currency: originalInvoice.currency,
        billingAddressId: originalInvoice.billingAddressId,
        paymentTerms: originalInvoice.paymentTerms,
        items: creditNoteItems.map(item => ({
          orderItemId: item.orderItemId,
          description: item.description,
          quantity: item.quantity,
          unitPrice: -Math.abs(item.unitPrice), // Negative for credit note
          unitTax: -Math.abs(item.unitTax),
          itemType: item.itemType
        })),
        notes: `Credit note for ${originalInvoice.invoiceNumber}. Reason: ${reason}`,
        metadata: {
          originalInvoiceId,
          originalInvoiceNumber: originalInvoice.invoiceNumber,
          reason
        }
      };

      const creditNote = await this.invoiceModel.createInvoice(creditNoteData);

      // Send notification
      await this.notificationService.sendInvoiceNotification(creditNote);

      this.emit('credit-note-created', { creditNote, originalInvoice, reason });

      return creditNote;

    } catch (error) {
      logger.error('Error creating credit note', { error: error.message, originalInvoiceId });
      throw error;
    }
  }

  async generateRecurringInvoices(): Promise<Invoice[]> {
    try {
      logger.info('Generating recurring invoices');

      // This would find all recurring invoice templates and generate new invoices
      // Placeholder implementation

      const recurringInvoices: Invoice[] = [];

      // Emit event for each generated recurring invoice
      for (const invoice of recurringInvoices) {
        this.emit('recurring-invoice-generated', { invoice });

        // Send notification
        await this.notificationService.sendInvoiceNotification(invoice);
      }

      logger.info('Recurring invoices generated', { count: recurringInvoices.length });

      return recurringInvoices;

    } catch (error) {
      logger.error('Error generating recurring invoices', { error: error.message });
      return [];
    }
  }

  private async calculateTaxForInvoice(data: CreateInvoiceRequest): Promise<CreateInvoiceRequest> {
    // Calculate tax based on UAE VAT rules (5% standard rate)
    const taxRate = 0.05; // 5% VAT

    const updatedItems = data.items.map(item => ({
      ...item,
      unitTax: item.unitTax || (item.unitPrice * taxRate)
    }));

    return {
      ...data,
      items: updatedItems
    };
  }

  private generateInvoiceHTML(invoice: Invoice): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice ${invoice.invoiceNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
          .header { text-align: center; margin-bottom: 30px; }
          .invoice-details { display: flex; justify-content: space-between; margin-bottom: 30px; }
          .billing-info { margin-bottom: 30px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f2f2f2; }
          .totals { text-align: right; margin-top: 20px; }
          .footer { margin-top: 50px; text-align: center; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>INVOICE</h1>
          <h2>${invoice.invoiceNumber}</h2>
        </div>

        <div class="invoice-details">
          <div>
            <h3>Invoice Date</h3>
            <p>${invoice.createdAt.toLocaleDateString()}</p>
          </div>
          <div>
            <h3>Due Date</h3>
            <p>${invoice.dueDate?.toLocaleDateString() || 'N/A'}</p>
          </div>
          <div>
            <h3>Status</h3>
            <p>${invoice.status.toUpperCase()}</p>
          </div>
        </div>

        <div class="billing-info">
          <h3>Bill To</h3>
          <!-- Billing address would go here -->
        </div>

        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Tax</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            <!-- Invoice items would go here -->
          </tbody>
        </table>

        <div class="totals">
          <p>Subtotal: ${invoice.currency} ${invoice.subtotal.toFixed(2)}</p>
          <p>Tax: ${invoice.currency} ${invoice.taxAmount.toFixed(2)}</p>
          <p><strong>Total: ${invoice.currency} ${invoice.totalAmount.toFixed(2)}</strong></p>
          <p>Paid: ${invoice.currency} ${invoice.paidAmount.toFixed(2)}</p>
          <p><strong>Due: ${invoice.currency} ${invoice.dueAmount.toFixed(2)}</strong></p>
        </div>

        <div class="footer">
          <p>Thank you for your business!</p>
          <p>GarHub Automotive Parts Marketplace</p>
        </div>
      </body>
      </html>
    `;
  }
}