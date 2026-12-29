package kh.edu.istad.platform.product;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;
import org.springframework.data.mongodb.repository.ReactiveMongoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;

@SpringBootApplication
public class ProductApplication {
    public static void main(String[] args) {
        SpringApplication.run(ProductApplication.class, args);
    }

    @Bean
    ApplicationRunner seedCatalog(ProductRepository products, ObjectMapper mapper) {
        return args -> {
            if (products.count().block() == 0) {
                try (var input = new ClassPathResource("products.json").getInputStream()) {
                    products.insert(java.util.List.of(mapper.readValue(input, Product[].class))).then().block();
                }
            }
        };
    }
}

@Document("products")
record Product(@Id String id, String sku, String name,
               @Field(targetType = FieldType.DECIMAL128) BigDecimal price,
               String category, String color, String detail) {}

interface ProductRepository extends ReactiveMongoRepository<Product, String> {}

@RestController
@RequestMapping("/api/products")
class ProductController {
    private final ProductRepository products;

    ProductController(ProductRepository products) {
        this.products = products;
    }

    @GetMapping
    Flux<Product> list() {
        return products.findAll().sort(java.util.Comparator.comparing(Product::id));
    }

    @GetMapping("/{id}")
    Mono<Product> get(@PathVariable String id) {
        return products.findById(id).switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }
}
