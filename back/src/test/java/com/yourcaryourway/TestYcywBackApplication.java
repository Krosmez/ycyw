package com.yourcaryourway;

import org.springframework.boot.SpringApplication;

public class TestYcywBackApplication {

	public static void main(String[] args) {
		SpringApplication.from(YcywBackApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
