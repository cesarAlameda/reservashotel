package com.csaralameda.reservashotel.billing;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Immutable once issued: it copies every value it prints. Mistakes are corrected with a credit note. */
@Entity
@Table(name = "invoices")
@Getter
@Setter
public class Invoice {

    public enum Kind {
        INVOICE, CREDIT_NOTE
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private Long bookingId;
    @Enumerated(EnumType.STRING)
    private Kind kind;
    private int fiscalYear;
    private int sequence;
    private String number;
    private LocalDate issuedOn;
    @ManyToOne(fetch = FetchType.LAZY)
    private Invoice rectifies;
    private String issuerName;
    private String issuerTaxId;
    private String issuerAddress;
    private String customerName;
    private String customerTaxId;
    private String customerAddress;
    private String currency;
    private String taxName;
    private BigDecimal taxRate;
    private BigDecimal netAmount;
    private BigDecimal taxAmount;
    private BigDecimal total;
    private Instant createdAt = Instant.now();

    @ElementCollection
    @CollectionTable(name = "invoice_lines", joinColumns = @JoinColumn(name = "invoice_id"))
    @OrderColumn(name = "position")
    private List<InvoiceLine> lines = new ArrayList<>();
}
