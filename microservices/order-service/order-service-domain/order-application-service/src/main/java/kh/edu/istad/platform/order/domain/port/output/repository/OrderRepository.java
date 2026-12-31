package kh.edu.istad.platform.order.domain.port.output.repository;

import kh.edu.istad.platform.order.domain.entity.Order;
import reactor.core.publisher.Mono;

public interface OrderRepository {
    Mono<Order> saveOrder(Order order);
}
