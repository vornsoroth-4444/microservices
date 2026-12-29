package kh.edu.istad.platform.customer;

import kh.edu.istad.platform.customer.domain.valueobject.CustomerStatus;
import kh.edu.istad.platform.customer.persistence.document.CustomerDocument;
import kh.edu.istad.platform.customer.persistence.repository.CustomerMongoRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;

@RestController
class CheckoutProfileController {
    private final CustomerMongoRepository customers;
    private final String secret;

    CheckoutProfileController(CustomerMongoRepository customers, @Value("${checkout.secret:}") String secret) {
        this.customers = customers;
        this.secret = secret;
    }

    record Identity(UUID id, String username, String name, String email) {}
    record Profile(String id, String username, String givenName, String familyName, String email) {}

    @PostMapping("/internal/checkout/profile")
    Mono<Profile> profile(@RequestHeader("X-Checkout-Key") String key, @RequestBody Identity user) {
        if (secret.isBlank() || !MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8),
                key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        // Only bind by the immutable, verified IAM subject. Never merge by email.
        String id = user.id().toString();
        String[] names = user.name().split(" ", 2);
        return customers.findById(id)
                .switchIfEmpty(Mono.defer(() -> customers.insert(CustomerDocument.builder()
                        .id(id).username(user.username()).email(user.email())
                        .givenName(names[0]).familyName(names.length > 1 ? names[1] : "")
                        .status(CustomerStatus.ACTIVE).build())))
                .onErrorResume(DuplicateKeyException.class, e -> customers.findById(id))
                .filter(customer -> customer.getStatus() == CustomerStatus.ACTIVE)
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.FORBIDDEN)))
                .map(c -> new Profile(c.getId(), c.getUsername(), c.getGivenName(), c.getFamilyName(), c.getEmail()));
    }
}
