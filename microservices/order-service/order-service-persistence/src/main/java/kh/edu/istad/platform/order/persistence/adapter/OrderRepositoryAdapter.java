package kh.edu.istad.platform.order.persistence.adapter;

import kh.edu.istad.platform.order.domain.entity.Order;
import kh.edu.istad.platform.order.domain.port.output.repository.OrderRepository;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;

 @Component
public class OrderRepositoryAdapter implements OrderRepository {
    @Override
    public Mono<Order> saveOrder(Order order) {
        return null;
    }
}
