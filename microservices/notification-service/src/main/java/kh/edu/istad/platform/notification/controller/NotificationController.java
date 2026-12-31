package kh.edu.istad.platform.notification.controller;

import kh.edu.istad.common.kafka.notification.model.NotificationEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/notifications")
public class NotificationController {

    private final KafkaTemplate<String, NotificationEvent> kafkaTemplate;
    @PostMapping
    public Mono<Void> listen(@RequestBody NotificationEvent notificationEvent) {

        kafkaTemplate.send("notification.events",notificationEvent.key(),notificationEvent);
        return Mono.empty();
    }
}
