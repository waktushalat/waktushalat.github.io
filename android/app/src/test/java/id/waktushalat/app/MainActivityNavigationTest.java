package id.waktushalat.app;

import org.junit.Test;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class MainActivityNavigationTest {
    @Test
    public void identifiesMainPagePaths() {
        assertTrue(MainActivity.isMainPage(null));
        assertTrue(MainActivity.isMainPage("/"));
        assertTrue(MainActivity.isMainPage("/index.html"));
        assertFalse(MainActivity.isMainPage("/jakarta/"));
        assertFalse(MainActivity.isMainPage("/jakarta/index.html"));
    }
}
