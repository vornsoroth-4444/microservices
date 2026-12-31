package kh.edu.istad.platform.email.listener;

import kh.edu.istad.common.kafka.notification.model.NotificationEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
@Slf4j
@RequiredArgsConstructor
public class NotificationListener {

//    private final ObjectMapper objectMapper;

    @KafkaListener(
            topics = "notification.events",
            groupId = "${spring.application.name}"
    )
    public void listen(NotificationEvent notificationEvent) {
//        NotificationEvent notificationDto = objectMapper.readValue(message, NotificationEvent.class);
        log.info("Received message: {}", notificationEvent);
        log.info("Received message: {}", notificationEvent.key());
        log.info("Received message: {}", notificationEvent.message());
    }
}
