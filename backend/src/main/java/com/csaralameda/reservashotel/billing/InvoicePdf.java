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

    private static final Color INK = new Color(0x1C, 0x1A, 0x17);
    private static final Color MUTED = new Color(0x5F, 0x5A, 0x52);
    private static final Color RULE = new Color(0xCF, 0xCB, 0xC4);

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
        head.addCell(block(title(invoice.getIssuerName()), text(nn(invoice.getIssuerTaxId()), 9, Font.NORMAL, MUTED),
                text(nn(invoice.getIssuerAddress()), 9, Font.NORMAL, MUTED)));
        boolean credit = invoice.getKind() == Invoice.Kind.CREDIT_NOTE;
        PdfPCell title = block(title(credit ? t("Factura rectificativa", "Credit note") : t("Factura", "Invoice")),
                code(invoice.getNumber(), 11, INK),
                code(invoice.getIssuedOn().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")), 9, MUTED),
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
        lines.addCell(heading(t("Concepto", "Description"), true));
        for (String heading : new String[]{t("Cant.", "Qty"), t("Precio", "Price"), t("Importe", "Amount")}) {
            lines.addCell(heading(heading, false));
        }
        for (InvoiceLine l : invoice.getLines()) {
            lines.addCell(cell(l.description(), 10, Font.NORMAL, INK, true));
            lines.addCell(figure(String.valueOf(l.quantity()), 9.5f, Font.NORMAL));
            lines.addCell(figure(money(l.unitPrice()), 9.5f, Font.NORMAL));
            lines.addCell(figure(money(l.amount()), 9.5f, Font.NORMAL));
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
        table.addCell(figure(money(amount), strong ? 11.5f : 9.5f, style));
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

    /** Column heading: light capitals on charcoal, as in the tables of the app. */
    private static PdfPCell heading(String value, boolean left) {
        PdfPCell c = cell(new Phrase(value.toUpperCase(Locale.ROOT), FontFactory.getFont(FontFactory.COURIER, BaseFont.CP1252, BaseFont.NOT_EMBEDDED, 8, Font.NORMAL, new Color(0xF2, 0xEF, 0xE9))), left);
        c.setBackgroundColor(INK);
        c.setPaddingLeft(6);
        c.setPaddingRight(6);
        return c;
    }

    private static PdfPCell figure(String value, float size, int style) {
        return cell(new Phrase(value, FontFactory.getFont(FontFactory.COURIER, BaseFont.CP1252, BaseFont.NOT_EMBEDDED, size, style, INK)), false);
    }

    private static PdfPCell cell(String value, float size, int style, Color color, boolean left) {
        return cell(new Phrase(value, font(size, style, color)), left);
    }

    private static PdfPCell cell(Phrase content, boolean left) {
        PdfPCell c = new PdfPCell(content);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(RULE);
        c.setPaddingTop(7);
        c.setPaddingBottom(8);
        c.setPaddingLeft(6);
        c.setPaddingRight(6);
        c.setHorizontalAlignment(left ? Element.ALIGN_LEFT : Element.ALIGN_RIGHT);
        return c;
    }

    private static Paragraph text(String value, float size, int style, Color color) {
        Paragraph p = new Paragraph(value, font(size, style, color));
        p.setLeading(size * 1.4f);
        return p;
    }

    private static Paragraph title(String value) {
        Paragraph p = new Paragraph(value, FontFactory.getFont(FontFactory.TIMES_ROMAN, BaseFont.CP1252, BaseFont.NOT_EMBEDDED, 19, Font.NORMAL, INK));
        p.setLeading(24);
        return p;
    }

    private static Paragraph code(String value, float size, Color color) {
        Paragraph p = new Paragraph(value, FontFactory.getFont(FontFactory.COURIER, BaseFont.CP1252, BaseFont.NOT_EMBEDDED, size, Font.NORMAL, color));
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
