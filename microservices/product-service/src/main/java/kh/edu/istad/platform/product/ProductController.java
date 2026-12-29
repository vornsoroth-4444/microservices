package kh.edu.istad.platform.product;

import io.r2dbc.spi.Row;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.r2dbc.core.DatabaseClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.math.BigDecimal;
import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/api/products")
@Transactional(readOnly = true)
class ProductController {
    // Existing Order UUIDs share no IDs with the integer keys in ecom_db.
    private static final UUID PREFIX = UUID.fromString("b41aa5bc-03fd-48db-9000-000000000000");
    private static final String CATALOG = """
            SELECT p.id, p.name, p.price, p.thumbnail,
                   COALESCE(p.description, '') AS detail,
                   COALESCE(c.name, '') AS category,
                   CASE WHEN p.is_available THEN GREATEST(0, p.qty) ELSE 0 END AS quantity
              FROM public.product_tbl p
              LEFT JOIN public.category_tbl c ON c.id = p.category_id AND c.is_deleted IS NOT TRUE
             WHERE p.is_deleted IS NOT TRUE AND p.price > 0 AND p.price < 10000000000
               AND length(trim(p.name)) > 0
            """;

    private final DatabaseClient db;
    private final String imageBase;

    ProductController(DatabaseClient db, @Value("${catalog.image-base-url:}") String imageBase) {
        this.db = db;
        this.imageBase = imageBase.replaceAll("/+$", "");
    }

    record Product(UUID id, String sku, String name, BigDecimal price, int quantity,
                   String category, String detail, String imageUrl) {}

    static UUID checkoutId(int id) {
        return new UUID(PREFIX.getMostSignificantBits(), PREFIX.getLeastSignificantBits() | Integer.toUnsignedLong(id));
    }

    String imageUrl(String value) {
        return resolveImage(imageBase, value);
    }

    static String resolveImage(String imageBase, String value) {
        if (value == null || value.isBlank()) return null;
        if (value.matches("/catalog/(tote|bottle|pouch)[.]svg")) return value;
        if (value.matches("/api/product-images/[a-f0-9]{32}[.]webp")) return value;
        try {
            URI uri = URI.create(value.trim());
            if (!uri.isAbsolute()) {
                if (imageBase.isBlank() || uri.getRawAuthority() != null || value.contains("..")) return null;
                uri = URI.create(imageBase + "/" + value.trim().replaceFirst("^/+", ""));
            }
            if (uri.getHost() == null || uri.getUserInfo() != null) return null;
            if ("https".equalsIgnoreCase(uri.getScheme()) || ("http".equalsIgnoreCase(uri.getScheme()) &&
                    ("localhost".equals(uri.getHost()) || "127.0.0.1".equals(uri.getHost())))) return uri.toASCIIString();
        } catch (IllegalArgumentException ignored) {
            // Legacy rows can contain filenames that are not URLs.
        }
        return null;
    }

    private Product read(Row row) {
        int id = row.get("id", Integer.class);
        return new Product(checkoutId(id), "ecom-" + id, row.get("name", String.class),
                row.get("price", BigDecimal.class), row.get("quantity", Integer.class),
                row.get("category", String.class), row.get("detail", String.class),
                imageUrl(row.get("thumbnail", String.class)));
    }

    @GetMapping
    public Flux<Product> list() {
        return db.sql(CATALOG + " ORDER BY p.id").map((row, meta) -> read(row)).all();
    }

    @GetMapping("/{id}")
    public Mono<Product> get(@PathVariable UUID id) {
        int key = (int) id.getLeastSignificantBits();
        if (!checkoutId(key).equals(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return db.sql(CATALOG + " AND p.id = :key").bind("key", key)
                .map((row, meta) -> read(row)).one()
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }
}
