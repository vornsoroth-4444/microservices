package kh.edu.istad.platform.order.client.httpClient;

import kh.edu.istad.platform.order.domain.query.dto.QueryCustomerResult;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@HttpExchange("api/customers")
public interface CustomerHttpClient {
    @GetExchange
    Flux<QueryCustomerResult> queryCustomer();

    @GetExchange("/{id}")
    Mono<QueryCustomerResult> getCustomerById(@PathVariable String id);

    @GetExchange
    Mono<Void> createCustomer(@RequestBody QueryCustomerResult customer);
}
