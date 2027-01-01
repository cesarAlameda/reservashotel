package com.csaralameda.reservashotel.billing;

import jakarta.persistence.Embeddable;

import java.math.BigDecimal;

@Embeddable
public record InvoiceLine(String description, int quantity, BigDecimal unitPrice, BigDecimal amount) {
}
