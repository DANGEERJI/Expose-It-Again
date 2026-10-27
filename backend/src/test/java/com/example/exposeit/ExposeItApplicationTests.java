package com.example.exposeit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:postgresql://localhost:5432/exposeit_database",
    "spring.datasource.username=exposeit_user_hakim",
    "spring.datasource.password=hakim_op_in_the_chat",
    "application.security.jwt=WmpnMmEyVmpNR0V4TWpVeFltWXlaR1UxT1dKaVkyTmpabUUzT1RRMllqaz0="
})
class ExposeItApplicationTests {

    @Test
    void contextLoads() {
    }

}
