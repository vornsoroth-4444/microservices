package kh.edu.istad.platform.order.persistence.adapter;

import kh.edu.istad.platform.order.domain.entity.Business;
import kh.edu.istad.platform.order.domain.port.output.repository.BusinessRepository;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;

@Component
public class BusinessRepositoryAdapter implements BusinessRepository {
    @Override
    public Mono<Business> findBusiness(Business business) {
        return null;
    }
}
