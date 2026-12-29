package kh.edu.istad.platform.product;

import io.r2dbc.spi.Row;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.r2dbc.core.DatabaseClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/internal/admin")
class ProductAdminController {
    private final DatabaseClient db;
    private final String secret;
    private final String imageBase;

    ProductAdminController(DatabaseClient db, @Value("${checkout.secret:}") String secret,
                           @Value("${catalog.image-base-url:}") String imageBase) {
        this.db = db;
        this.secret = secret;
        this.imageBase = imageBase.replaceAll("/+$", "");
    }

    @ModelAttribute
    void authorize(@RequestHeader("X-Checkout-Key") String key) {
        if (secret.isBlank() || !MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8),
                key.getBytes(StandardCharsets.UTF_8))) throw new ResponseStatusException(FORBIDDEN);
    }

    record Category(int id, String name) {}
    record Item(UUID id, String sku, String name, String detail, BigDecimal price, Integer quantity,
                Integer categoryId, boolean available, String imageUrl, String revision) {}
    record Changes(String name, String detail, BigDecimal price, Integer quantity, Integer categoryId,
                   Boolean available, String image, boolean removeImage, String revision) {}

    private static final String COLUMNS = """
            id, name, description, price, qty, category_id, is_available, thumbnail,
            CAST(xmin AS text) AS revision
            """;

    private Item read(Row row) {
        int key = row.get("id", Integer.class);
        return new Item(ProductController.checkoutId(key), "ecom-" + key,
                row.get("name", String.class), row.get("description", String.class),
                row.get("price", BigDecimal.class), row.get("qty", Integer.class),
                row.get("category_id", Integer.class), Boolean.TRUE.equals(row.get("is_available", Boolean.class)),
                ProductController.resolveImage(imageBase, row.get("thumbnail", String.class)),
                row.get("revision", String.class));
    }

    @GetMapping("/categories")
    Flux<Category> categories() {
        return db.sql("SELECT id, name FROM public.category_tbl WHERE is_deleted IS NOT TRUE AND name IS NOT NULL ORDER BY name")
                .map((row, meta) -> new Category(row.get("id", Integer.class), row.get("name", String.class))).all();
    }

    @GetMapping("/products")
    Flux<Item> products() {
        return db.sql("SELECT " + COLUMNS + " FROM public.product_tbl WHERE is_deleted IS NOT TRUE ORDER BY id DESC")
                .map((row, meta) -> read(row)).all();
    }

    @PostMapping("/products")
    @ResponseStatus(CREATED)
    @Transactional
    public Mono<Item> create(@RequestBody Changes changes) {
        return save(null, changes);
    }

    @PutMapping("/products/{id}")
    @Transactional
    public Mono<Item> update(@PathVariable UUID id, @RequestBody Changes changes) {
        int key = (int) id.getLeastSignificantBits();
        if (!ProductController.checkoutId(key).equals(id)) throw new ResponseStatusException(NOT_FOUND);
        if (changes.revision() == null) throw new ResponseStatusException(BAD_REQUEST);
        return save(key, changes);
    }

    private Mono<Item> save(Integer key, Changes change) {
        if (change.name() == null || change.name().isBlank() || change.name().length() > 255 ||
                change.detail() == null || change.detail().length() > 255 ||
                change.price() == null || change.price().signum() <= 0 || change.price().scale() > 2 ||
                change.price().compareTo(new BigDecimal("10000000000")) >= 0 ||
                change.quantity() == null || change.quantity() < 0 || change.available() == null ||
                (change.image() != null && !change.image().matches("/api/product-images/[a-f0-9]{32}[.]webp"))) {
            throw new ResponseStatusException(BAD_REQUEST);
        }

        Mono<Void> checkCategory = change.categoryId() == null ? Mono.empty() :
                db.sql("SELECT id FROM public.category_tbl WHERE id = :category AND is_deleted IS NOT TRUE")
                        .bind("category", change.categoryId()).fetch().one()
                        .switchIfEmpty(Mono.error(new ResponseStatusException(BAD_REQUEST, "Unknown category"))).then();

        DatabaseClient.GenericExecuteSpec query;
        if (key == null) {
            query = db.sql("""
                    INSERT INTO public.product_tbl(name, description, price, qty, category_id, is_available, is_deleted, thumbnail)
                    VALUES (:name, :detail, :price, :quantity, :category, :available, false, :image)
                    RETURNING
                    """ + COLUMNS);
        } else {
            // xmin changes after every PostgreSQL update, including inventory edits by other applications.
            query = db.sql("""
                    UPDATE public.product_tbl SET name = :name, description = :detail, price = :price,
                        qty = :quantity, category_id = :category, is_available = :available,
                        thumbnail = CASE WHEN :remove THEN NULL ELSE COALESCE(:image, thumbnail) END
                    WHERE id = :id AND is_deleted IS NOT TRUE AND CAST(xmin AS text) = :revision
                    RETURNING
                    """ + COLUMNS).bind("id", key).bind("revision", change.revision()).bind("remove", change.removeImage());
        }
        query = change.categoryId() == null ? query.bindNull("category", Integer.class) : query.bind("category", change.categoryId());
        query = change.image() == null ? query.bindNull("image", String.class) : query.bind("image", change.image());
        return checkCategory.then(query.bind("name", change.name().trim()).bind("detail", change.detail())
                .bind("price", change.price()).bind("quantity", change.quantity()).bind("available", change.available())
                .map((row, meta) -> read(row)).one()
                .switchIfEmpty(Mono.error(new ResponseStatusException(CONFLICT, "Product changed"))));
    }
}
