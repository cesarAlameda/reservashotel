package com.csaralameda.reservashotel.common;

import com.csaralameda.reservashotel.auth.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditEventRepository events;

    public void record(Long propertyId, String entity, Long entityId, String action, String detail) {
        AuditEvent e = new AuditEvent();
        e.setPropertyId(propertyId);
        e.setEntity(entity);
        e.setEntityId(entityId);
        e.setAction(action);
        e.setDetail(detail != null && detail.length() > 300 ? detail.substring(0, 300) : detail);
        e.setActor(CurrentUser.nameOr("online"));
        events.save(e);
    }

    public List<AuditEvent> history(String entity, Long entityId) {
        return events.findByEntityAndEntityIdOrderByIdDesc(entity, entityId);
    }
}
