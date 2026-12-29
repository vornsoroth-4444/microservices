package kh.edu.istad.platform.order;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.r2dbc.core.DatabaseClient;
import org.springframework.transaction.reactive.TransactionalOperator;
import org.springframework.transaction.ReactiveTransactionManager;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/internal/checkout/orders")
class CheckoutController {
    private final DatabaseClient db;
    private final TransactionalOperator transaction;
    private final WebClient products;
    private final String secret;

    CheckoutController(DatabaseClient db, ReactiveTransactionManager manager,
                       @Value("${product.url:http://localhost:9093}") String url,
                       @Value("${checkout.secret:}") String secret) {
        this.db = db;
        this.transaction = TransactionalOperator.create(manager);
        this.products = WebClient.create(url);
        this.secret = secret;
    }

    @ModelAttribute
    void authorize(@RequestHeader("X-Checkout-Key") String key) {
        if (secret.isBlank() || !MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8),
                key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(FORBIDDEN);
        }
    }

    record CartItem(UUID id, int quantity) {}
    record Cart(List<CartItem> items) {}
    record Product(UUID id, String name, String sku, BigDecimal price, int quantity) {}
    record Line(UUID id, String name, String sku, BigDecimal price, int quantity) {
        BigDecimal subtotal() { return price.multiply(BigDecimal.valueOf(quantity)); }
    }
    record Order(UUID id, UUID customer_id, BigDecimal total_amount, String currency,
                 String status, UUID payment_id, List<Line> items) {}
    record Receipt(UUID payment_id, BigDecimal amount, String currency) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Mono<Order> place(@RequestHeader("X-Customer-Id") UUID owner, @RequestBody Cart cart) {
        var ids = new HashSet<UUID>();
        if (cart.items() == null || cart.items().isEmpty() || cart.items().size() > 50 ||
                cart.items().stream().anyMatch(i -> i == null || i.id() == null || !ids.add(i.id())
                        || i.quantity() < 1 || i.quantity() > 99)) {
            throw new ResponseStatusException(BAD_REQUEST);
        }
        return Flux.fromIterable(cart.items()).flatMapSequential(item ->
                products.get().uri("/api/products/{id}", item.id()).retrieve()
                        .onStatus(status -> status.value() == 404, r -> Mono.error(new ResponseStatusException(NOT_FOUND)))
                        .bodyToMono(Product.class).timeout(Duration.ofSeconds(5))
                        .onErrorMap(e -> !(e instanceof ResponseStatusException), e -> new ResponseStatusException(BAD_GATEWAY))
                        .filter(p -> item.id().equals(p.id()) && p.price().signum() > 0 && p.price().scale() <= 2)
                        .switchIfEmpty(Mono.error(new ResponseStatusException(BAD_GATEWAY)))
                        .filter(p -> item.quantity() <= p.quantity())
                        .switchIfEmpty(Mono.error(new ResponseStatusException(CONFLICT, "Insufficient stock")))
                        .map(p -> new Line(p.id(), p.name(), p.sku(), p.price(), item.quantity())), 8)
                .collectList().flatMap(lines -> save(owner, lines).as(transaction::transactional));
    }

    private Mono<Order> save(UUID owner, List<Line> lines) {
        UUID id = UUID.randomUUID();
        BigDecimal total = lines.stream().map(Line::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        // Keep orders within the numeric(12,2) limit of the payment ledger.
        if (total.compareTo(new BigDecimal("10000000000")) >= 0) {
            return Mono.error(new ResponseStatusException(BAD_REQUEST, "Order total is too large"));
        }
        return db.sql("""
                INSERT INTO orders(id, customer_id, price, currency, order_status, tracking_id)
                VALUES (:id, :owner, :total, 'USD', 'PENDING', :tracking)
                """).bind("id", id).bind("owner", owner).bind("total", total).bind("tracking", UUID.randomUUID())
                .fetch().rowsUpdated()
                .thenMany(Flux.range(0, lines.size()).concatMap(index -> {
                    Line line = lines.get(index);
                    return db.sql("""
                            INSERT INTO order_items(order_id, id, product_id, quantity, price, sub_total, product_name, sku)
                            VALUES (:order, :index, :product, :quantity, :price, :subtotal, :name, :sku)
                            """).bind("order", id).bind("index", index + 1).bind("product", line.id())
                            .bind("quantity", line.quantity()).bind("price", line.price())
                            .bind("subtotal", line.subtotal()).bind("name", line.name()).bind("sku", line.sku())
                            .fetch().rowsUpdated();
                })).then(Mono.just(new Order(id, owner, total, "USD", "PENDING", null, lines)));
    }

    @GetMapping("/{id}")
    Mono<Order> get(@PathVariable UUID id, @RequestHeader("X-Customer-Id") UUID owner) {
        return db.sql("""
                SELECT price, currency, order_status, payment_id FROM orders
                WHERE id = :id AND customer_id = :owner AND currency IS NOT NULL
                """).bind("id", id).bind("owner", owner)
                .map((row, meta) -> new Order(id, owner, row.get("price", BigDecimal.class),
                        row.get("currency", String.class), row.get("order_status", String.class),
                        row.get("payment_id", UUID.class), List.of()))
                .one().switchIfEmpty(Mono.error(new ResponseStatusException(NOT_FOUND)))
                .flatMap(order -> db.sql("SELECT * FROM order_items WHERE order_id = :id ORDER BY id")
                        .bind("id", id)
                        .map((row, meta) -> new Line(row.get("product_id", UUID.class), row.get("product_name", String.class),
                                row.get("sku", String.class), row.get("price", BigDecimal.class), row.get("quantity", Integer.class)))
                        .all().collectList().map(lines -> new Order(id, owner, order.total_amount(), order.currency(),
                                order.status(), order.payment_id(), lines)));
    }

    @PostMapping("/{id}/paid")
    Mono<Order> paid(@PathVariable UUID id, @RequestHeader("X-Customer-Id") UUID owner, @RequestBody Receipt receipt) {
        if (receipt.payment_id() == null || receipt.amount() == null || receipt.currency() == null)
            throw new ResponseStatusException(BAD_REQUEST);

        return db.sql("""
                UPDATE orders SET order_status = 'PAID', payment_id = :payment
                WHERE id = :id AND customer_id = :owner AND price = :amount AND currency = :currency
                AND order_status = 'PENDING' AND payment_id IS NULL
                """).bind("id", id).bind("owner", owner).bind("payment", receipt.payment_id())
                .bind("amount", receipt.amount()).bind("currency", receipt.currency())
                .fetch().rowsUpdated().then(get(id, owner))
                .filter(order -> "PAID".equals(order.status()) && receipt.payment_id().equals(order.payment_id())
                        && receipt.amount().compareTo(order.total_amount()) == 0 && receipt.currency().equals(order.currency()))
                .switchIfEmpty(Mono.error(new ResponseStatusException(CONFLICT)));
    }
}
