package kh.edu.istad.platform.product;

import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ProductControllerTests {
    @Test
    void integerProductIdsHaveStableDistinctCheckoutIds() {
        UUID id = ProductController.checkoutId(1);
        assertEquals(UUID.fromString("b41aa5bc-03fd-48db-9000-000000000001"), id);
        assertEquals(1, (int) id.getLeastSignificantBits());
        assertNotEquals(id, ProductController.checkoutId(2));
    }

    @Test
    void imageFilenamesRequireAnImageServer() {
        var catalog = new ProductController(null, "");
        assertNull(catalog.imageUrl("product-image.png"));
        assertNull(catalog.imageUrl("javascript:alert(1)"));
        assertNull(catalog.imageUrl("file:///photo.png"));
        assertEquals("https://shop.example/a.jpg", catalog.imageUrl("https://shop.example/a.jpg"));
        var withImages = new ProductController(null, "https://shop.example/images/");
        assertEquals("https://shop.example/images/laptop.jpg", withImages.imageUrl("/laptop.jpg"));
        assertNull(withImages.imageUrl("../private"));
    }
}
