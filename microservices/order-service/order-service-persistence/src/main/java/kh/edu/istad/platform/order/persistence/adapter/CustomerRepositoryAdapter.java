package kh.edu.istad.platform.order.persistence.adapter;

import kh.edu.istad.platform.order.domain.entity.Customer;
import kh.edu.istad.platform.order.domain.port.output.repository.CustomerRepository;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;

import java.util.UUID;

@Component
public class CustomerRepositoryAdapter implements CustomerRepository {
    @Override
    public Mono<Customer> findCustomer(UUID id) {
        return null;
    }
}
