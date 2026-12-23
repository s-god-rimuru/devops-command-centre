package com.dcc;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class DevOpsCommandCenterApplication {

    public static void main(String[] args) {
        SpringApplication.run(DevOpsCommandCenterApplication.class, args);
    }
}
