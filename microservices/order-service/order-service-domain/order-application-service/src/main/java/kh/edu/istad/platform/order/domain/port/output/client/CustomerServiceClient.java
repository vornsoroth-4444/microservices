package kh.edu.istad.platform.order.domain.port.output.client;

import kh.edu.istad.platform.order.domain.query.dto.GetCustomerResult;
import kh.edu.istad.platform.order.domain.query.dto.QueryCustomerResult;
import reactor.core.publisher.Flux;

public interface CustomerServiceClient {
    Flux<GetCustomerResult> getCustomerNames();
    Flux<QueryCustomerResult> queryCustomers();
}
