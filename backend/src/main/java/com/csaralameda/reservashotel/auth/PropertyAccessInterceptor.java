package com.csaralameda.reservashotel.auth;

import com.csaralameda.reservashotel.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

import java.util.Map;

/**
 * Tenant boundary. Every staff route lives under /properties/{propertyId}, so this is the only place that
 * has to check membership. It answers 404 to avoid revealing which properties exist.
 */
@Component
public class PropertyAccessInterceptor implements HandlerInterceptor {

    @Override
    @SuppressWarnings("unchecked")
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        var vars = (Map<String, String>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        String id = vars == null ? null : vars.get("propertyId");
        if (id != null) {
            if (!id.matches("\\d{1,18}") || !CurrentUser.get().canAccess(Long.valueOf(id))) {
                throw ApiException.notFound("Property");
            }
        }
        return true;
    }
}
