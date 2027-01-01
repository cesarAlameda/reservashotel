package com.csaralameda.reservashotel.rate;

import com.csaralameda.reservashotel.room.RoomType;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PricingServiceTest {

    private static final LocalDate MONDAY = LocalDate.of(2030, 7, 1);
    private long ids;

    private RoomType type() {
        RoomType t = new RoomType();
        t.setId(1L);
        t.setBasePrice(new BigDecimal("99.90"));
        return t;
    }

    private RateRule rule(Long typeId, RateRule.Adjustment adjustment, String amount, int priority) {
        RateRule r = new RateRule();
        r.setId(++ids);
        r.setRoomTypeId(typeId);
        r.setStartDate(MONDAY);
        r.setEndDate(MONDAY.plusDays(30));
        r.setAdjustment(adjustment);
        r.setAmount(new BigDecimal(amount));
        r.setPriority(priority);
        return r;
    }

    private Quote quote(int nights, RateRule... rules) {
        return PricingService.quote(type(), MONDAY, MONDAY.plusDays(nights), List.of(rules));
    }

    @Test
    void basePriceWithoutRules() {
        assertThat(quote(3).total()).isEqualByComparingTo("299.70");
    }

    @Test
    void percentageRoundsEachNightToCents() {
        assertThat(quote(1, rule(null, RateRule.Adjustment.PERCENT, "12.5", 0)).total()).isEqualTo(new BigDecimal("112.39"));
    }

    @Test
    void weekendRuleOnlyTouchesItsDays() {
        RateRule weekend = rule(null, RateRule.Adjustment.FIXED, "150", 0);
        weekend.setWeekdays(0b0110000);
        assertThat(quote(7, weekend).nights()).filteredOn(n -> n.price().compareTo(new BigDecimal("150")) == 0)
                .extracting(Quote.Night::date).containsExactly(MONDAY.plusDays(4), MONDAY.plusDays(5));
    }

    @Test
    void roomTypeRuleBeatsGeneralRuleAndThenPriorityDecides() {
        RateRule general = rule(null, RateRule.Adjustment.FIXED, "10", 100);
        RateRule low = rule(1L, RateRule.Adjustment.FIXED, "20", 1);
        RateRule high = rule(1L, RateRule.Adjustment.FIXED, "30", 2);
        RateRule otherType = rule(2L, RateRule.Adjustment.FIXED, "40", 99);
        assertThat(quote(1, general, high, low, otherType).total()).isEqualByComparingTo("30");
    }

    @Test
    void restrictions() {
        RateRule r = rule(null, RateRule.Adjustment.PERCENT, "0", 0);
        r.setMinNights(3);
        assertThat(quote(2, r).sellable()).isFalse();
        assertThat(quote(3, r).sellable()).isTrue();
        r.setClosed(true);
        assertThat(quote(3, r).sellable()).isFalse();
    }
}
