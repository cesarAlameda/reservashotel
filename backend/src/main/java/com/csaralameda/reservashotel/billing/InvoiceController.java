package com.csaralameda.reservashotel.billing;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}")
@PreAuthorize(Access.FRONT_DESK)
@RequiredArgsConstructor
public class InvoiceController {

    public record InvoiceRequest(@Size(max = 200) String customerName, @Size(max = 40) String customerTaxId,
                                 @Size(max = 400) String customerAddress) {
    }

    public record InvoiceView(Long id, Long bookingId, String number, Invoice.Kind kind, LocalDate issuedOn, String customerName,
                              BigDecimal netAmount, BigDecimal taxAmount, BigDecimal total) {
        static InvoiceView of(Invoice i) {
            return new InvoiceView(i.getId(), i.getBookingId(), i.getNumber(), i.getKind(), i.getIssuedOn(), i.getCustomerName(),
                    i.getNetAmount(), i.getTaxAmount(), i.getTotal());
        }
    }

    private final InvoiceService service;
    private final InvoiceRepository invoices;
    private final BookingRepository bookings;

    @GetMapping("/invoices")
    public PageResponse<InvoiceView> list(@PathVariable Long propertyId, @RequestParam(defaultValue = "0") int page) {
        return PageResponse.of(invoices.findByPropertyIdOrderByIdDesc(propertyId, PageRequest.of(Math.max(page, 0), 25)), InvoiceView::of);
    }

    @PostMapping("/bookings/{bookingId}/invoice")
    @ResponseStatus(HttpStatus.CREATED)
    public InvoiceView issue(@PathVariable Long propertyId, @PathVariable Long bookingId, @Valid @RequestBody InvoiceRequest r) {
        return InvoiceView.of(service.issue(propertyId, bookingId,
                new InvoiceService.Customer(r.customerName(), r.customerTaxId(), r.customerAddress())));
    }

    @PostMapping("/invoices/{id}/credit")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.CREATED)
    public InvoiceView credit(@PathVariable Long propertyId, @PathVariable Long id) {
        return InvoiceView.of(service.credit(propertyId, id));
    }

    @GetMapping("/invoices/{id}/pdf")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> pdf(@PathVariable Long propertyId, @PathVariable Long id) {
        Invoice i = invoices.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Invoice"));
        boolean en = bookings.findById(i.getBookingId()).map(b -> "en".equals(b.getLanguage())).orElse(false);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(i.getNumber() + ".pdf").build().toString())
                .body(InvoicePdf.render(i, en));
    }
}
