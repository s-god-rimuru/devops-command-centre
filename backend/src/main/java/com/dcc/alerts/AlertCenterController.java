package com.dcc.alerts;
import jakarta.validation.Valid; import org.springframework.http.HttpStatus; import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController @RequestMapping("/api/v1/alerts")
public class AlertCenterController {
 private final AlertCenterService service;
 public AlertCenterController(AlertCenterService service){this.service=service;}
 @GetMapping public List<AlertEventResponse> list(@RequestParam(required=false) String status){return service.listEvents(status);}
 @GetMapping("/rules") public List<AlertRuleResponse> rules(){return service.listRules();}
 @PutMapping("/rules/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
 public void update(@PathVariable long id,@Valid @RequestBody UpdateAlertRuleRequest req){service.updateRule(id,req);}
 @PostMapping("/{id}/acknowledge") @ResponseStatus(HttpStatus.NO_CONTENT)
 public void acknowledge(@PathVariable long id,@RequestHeader(value="X-DCC-Operator",required=false) String who){service.acknowledge(id,who);}
}
