package com.csaralameda.reservashotel.billing;

import org.openpdf.text.*;
import org.openpdf.text.pdf.*;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Currency;
import java.util.Locale;

final class InvoicePdf {

    private static final Color INK = new Color(0x12, 0x34, 0x3F);
    private static final Color MUTED = new Color(0x5C, 0x73, 0x7B);
    private static final Color RULE = new Color(0xD5, 0xE0, 0xE3);

    private final Invoice invoice;
    private final boolean en;
    private final NumberFormat money;

    private InvoicePdf(Invoice invoice, boolean en) {
        this.invoice = invoice;
        this.en = en;
        this.money = NumberFormat.getCurrencyInstance(en ? Locale.UK : Locale.of("es", "ES"));
        this.money.setCurrency(Currency.getInstance(invoice.getCurrency()));
    }

    static byte[] render(Invoice invoice, boolean en) {
        return new InvoicePdf(invoice, en).render();
    }

    private byte[] render() {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 56, 56, 56, 56);
        PdfWriter.getInstance(doc, out);
        doc.addTitle(invoice.getNumber());
        doc.open();

        PdfPTable head = table(3, 2);
        head.addCell(block(text(invoice.getIssuerName(), 15, Font.BOLD, INK), text(nn(invoice.getIssuerTaxId()), 9, Font.NORMAL, MUTED),
                text(nn(invoice.getIssuerAddress()), 9, Font.NORMAL, MUTED)));
        boolean credit = invoice.getKind() == Invoice.Kind.CREDIT_NOTE;
        PdfPCell title = block(text(credit ? t("Factura rectificativa", "Credit note") : t("Factura", "Invoice"), 15, Font.BOLD, INK),
                text(invoice.getNumber(), 11, Font.NORMAL, INK),
                text(invoice.getIssuedOn().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")), 9, Font.NORMAL, MUTED),
                text(credit ? t("Rectifica a ", "Corrects ") + invoice.getRectifies().getNumber() : "", 9, Font.NORMAL, MUTED));
        title.getCompositeElements().forEach(e -> ((Paragraph) e).setAlignment(Element.ALIGN_RIGHT));
        head.addCell(title);
        head.setSpacingAfter(34);
        doc.add(head);

        doc.add(text(t("Cliente", "Billed to"), 9, Font.NORMAL, MUTED));
        doc.add(text(invoice.getCustomerName(), 12, Font.BOLD, INK));
        doc.add(text(nn(invoice.getCustomerTaxId()), 9, Font.NORMAL, MUTED));
        Paragraph address = text(nn(invoice.getCustomerAddress()), 9, Font.NORMAL, MUTED);
        address.setSpacingAfter(26);
        doc.add(address);

        PdfPTable lines = table(6, 1, 2, 2);
        lines.addCell(cell(t("Concepto", "Description"), 9, Font.NORMAL, MUTED, true));
        for (String heading : new String[]{t("Cant.", "Qty"), t("Precio", "Price"), t("Importe", "Amount")}) {
            lines.addCell(cell(heading, 9, Font.NORMAL, MUTED, false));
        }
        for (InvoiceLine l : invoice.getLines()) {
            lines.addCell(cell(l.description(), 10, Font.NORMAL, INK, true));
            lines.addCell(cell(String.valueOf(l.quantity()), 10, Font.NORMAL, INK, false));
            lines.addCell(cell(money(l.unitPrice()), 10, Font.NORMAL, INK, false));
            lines.addCell(cell(money(l.amount()), 10, Font.NORMAL, INK, false));
        }
        lines.setSpacingAfter(18);
        doc.add(lines);

        PdfPTable totals = table(7, 2, 2);
        total(totals, t("Base imponible", "Net amount"), invoice.getNetAmount(), false);
        total(totals, invoice.getTaxName() + " " + invoice.getTaxRate().stripTrailingZeros().toPlainString() + " %", invoice.getTaxAmount(), false);
        total(totals, "Total", invoice.getTotal(), true);
        doc.add(totals);
        doc.close();
        return out.toByteArray();
    }

    private void total(PdfPTable table, String label, BigDecimal amount, boolean strong) {
        int style = strong ? Font.BOLD : Font.NORMAL;
        PdfPCell gap = new PdfPCell();
        gap.setBorder(Rectangle.NO_BORDER);
        table.addCell(gap);
        table.addCell(cell(label, strong ? 12 : 10, style, strong ? INK : MUTED, true));
        table.addCell(cell(money(amount), strong ? 12 : 10, style, INK, false));
    }

    private static PdfPTable table(float... widths) {
        PdfPTable t = new PdfPTable(widths);
        t.setWidthPercentage(100);
        return t;
    }

    private static PdfPCell block(Paragraph... paragraphs) {
        PdfPCell c = new PdfPCell();
        c.setBorder(Rectangle.NO_BORDER);
        c.setPadding(0);
        for (Paragraph p : paragraphs) {
            c.addElement(p);
        }
        return c;
    }

    private static PdfPCell cell(String value, float size, int style, Color color, boolean left) {
        PdfPCell c = new PdfPCell(new Phrase(value, font(size, style, color)));
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(RULE);
        c.setPaddingTop(7);
        c.setPaddingBottom(8);
        c.setPaddingLeft(0);
        c.setPaddingRight(0);
        c.setHorizontalAlignment(left ? Element.ALIGN_LEFT : Element.ALIGN_RIGHT);
        return c;
    }

    private static Paragraph text(String value, float size, int style, Color color) {
        Paragraph p = new Paragraph(value, font(size, style, color));
        p.setLeading(size * 1.4f);
        return p;
    }

    private static Font font(float size, int style, Color color) {
        return FontFactory.getFont(FontFactory.HELVETICA, BaseFont.CP1252, BaseFont.NOT_EMBEDDED, size, style, color);
    }

    private String money(BigDecimal v) {
        return money.format(v);
    }

    private String t(String es, String english) {
        return en ? english : es;
    }

    private static String nn(String s) {
        return s == null ? "" : s;
    }
}
