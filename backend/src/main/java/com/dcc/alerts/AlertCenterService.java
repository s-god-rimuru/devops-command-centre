package com.dcc.alerts;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal; import java.util.List; import java.util.Map;

@Service
public class AlertCenterService {
 private final JdbcTemplate jdbc;
 public AlertCenterService(JdbcTemplate jdbc){this.jdbc=jdbc;}

 @Scheduled(fixedDelay=30000) @Transactional
 public void evaluate(){ evalHost(); evalDisk(); evalNetwork(); evalOffline(); }

 private void evalHost(){
  List<Map<String,Object>> rows=jdbc.queryForList("""
   SELECT a.agent_id,a.hostname,m.cpu_usage_percent,m.memory_usage_percent FROM agents a
   JOIN agent_metrics m ON m.id=(SELECT x.id FROM agent_metrics x WHERE x.agent_id=a.agent_id ORDER BY x.collected_at DESC LIMIT 1)
   """);
  for(var r:rows){String id=r.get("agent_id").toString(),h=r.get("hostname").toString();
   eval("cpu_high",id,h,"host","CPU utilization",(BigDecimal)r.get("cpu_usage_percent"));
   eval("memory_high",id,h,"host","Memory utilization",(BigDecimal)r.get("memory_usage_percent"));}
 }
 private void evalDisk(){
  List<Map<String,Object>> rows=jdbc.queryForList("""
   SELECT a.agent_id,a.hostname,d.mount_point,d.usage_percent FROM agents a
   JOIN agent_disk_metrics d ON d.id=(SELECT x.id FROM agent_disk_metrics x WHERE x.agent_id=a.agent_id
   AND x.mount_point=d.mount_point ORDER BY x.collected_at DESC LIMIT 1)
   """);
  for(var r:rows)eval("disk_high",r.get("agent_id").toString(),r.get("hostname").toString(),
   r.get("mount_point").toString(),"Filesystem utilization",(BigDecimal)r.get("usage_percent"));
 }
 private void evalNetwork(){
  List<Map<String,Object>> rows=jdbc.queryForList("""
   SELECT a.agent_id,a.hostname,n.interface_name,
   GREATEST(0,(n.rx_errors+n.tx_errors+n.rx_dropped+n.tx_dropped) -
     COALESCE((SELECT p.rx_errors+p.tx_errors+p.rx_dropped+p.tx_dropped
       FROM agent_network_metrics p WHERE p.agent_id=n.agent_id AND p.interface_name=n.interface_name
       AND p.id<>n.id ORDER BY p.collected_at DESC LIMIT 1),0)) issue_count
   FROM agents a JOIN agent_network_metrics n ON n.id=(SELECT x.id FROM agent_network_metrics x
   WHERE x.agent_id=a.agent_id AND x.interface_name=n.interface_name ORDER BY x.collected_at DESC LIMIT 1)
   """);
  for(var r:rows)eval("network_errors",r.get("agent_id").toString(),r.get("hostname").toString(),
   r.get("interface_name").toString(),"Cumulative interface errors/drops",new BigDecimal(r.get("issue_count").toString()));
 }
 private void evalOffline(){
  List<Map<String,Object>> rows=jdbc.queryForList("SELECT agent_id,hostname FROM agents WHERE status='OFFLINE'");
  for(var r:rows)fire("agent_offline",r.get("agent_id").toString(),r.get("hostname").toString(),
   "host","CRITICAL","Agent heartbeat lost; agent is OFFLINE",null,null);
  jdbc.update("""
   UPDATE alert_events SET status='RESOLVED',resolved_at=UTC_TIMESTAMP(6)
   WHERE rule_key='agent_offline' AND status IN ('FIRING','ACKNOWLEDGED')
   AND agent_id IN (SELECT agent_id FROM agents WHERE status='ONLINE')
   """);
 }
 private void eval(String key,String agent,String host,String resource,String label,BigDecimal value){
  if(value==null)return;
  List<Map<String,Object>> rr=jdbc.queryForList("SELECT warning_threshold,critical_threshold,enabled FROM alert_rules WHERE rule_key=?",key);
  if(rr.isEmpty()||!Boolean.TRUE.equals(rr.get(0).get("enabled")))return;
  BigDecimal warn=(BigDecimal)rr.get(0).get("warning_threshold"),crit=(BigDecimal)rr.get(0).get("critical_threshold");
  if(value.compareTo(crit)>0)fire(key,agent,host,resource,"CRITICAL",label+" is "+value+" (critical "+crit+")",value,crit);
  else if(value.compareTo(warn)>0)fire(key,agent,host,resource,"WARNING",label+" is "+value+" (warning "+warn+")",value,warn);
  else resolve(key,agent,resource);
 }
 private void fire(String key,String agent,String host,String resource,String severity,String summary,BigDecimal value,BigDecimal threshold){
  List<Long> ids=jdbc.query("SELECT id FROM alert_events WHERE rule_key=? AND agent_id=? AND resource=? AND status IN ('FIRING','ACKNOWLEDGED') ORDER BY id DESC LIMIT 1",
   (rs,n)->rs.getLong(1),key,agent,resource);
  if(ids.isEmpty())jdbc.update("""
   INSERT INTO alert_events(rule_key,agent_id,hostname,resource,severity,status,summary,observed_value,threshold_value)
   VALUES(?,?,?,?,?,'FIRING',?,?,?)
   """,key,agent,host,resource,severity,summary,value,threshold);
  else jdbc.update("UPDATE alert_events SET hostname=?,severity=?,summary=?,observed_value=?,threshold_value=?,last_seen_at=UTC_TIMESTAMP(6) WHERE id=?",
   host,severity,summary,value,threshold,ids.get(0));
 }
 private void resolve(String key,String agent,String resource){jdbc.update("""
  UPDATE alert_events SET status='RESOLVED',resolved_at=UTC_TIMESTAMP(6)
  WHERE rule_key=? AND agent_id=? AND resource=? AND status IN ('FIRING','ACKNOWLEDGED')
  """,key,agent,resource);}

 @Transactional(readOnly=true) public List<AlertEventResponse> listEvents(String status){
  String sql="""
   SELECT id,rule_key,agent_id,hostname,resource,severity,status,summary,observed_value,threshold_value,
   first_seen_at,last_seen_at,acknowledged_at,acknowledged_by,resolved_at FROM alert_events
   """;
  if("ACTIVE".equalsIgnoreCase(status))sql+=" WHERE status IN ('FIRING','ACKNOWLEDGED')";
  else if(status!=null&&!status.isBlank())sql+=" WHERE status=?";
  sql+=" ORDER BY CASE severity WHEN 'CRITICAL' THEN 0 ELSE 1 END,last_seen_at DESC LIMIT 500";
  if(status!=null&&!status.isBlank()&&!"ACTIVE".equalsIgnoreCase(status))return jdbc.query(sql,(rs,n)->map(rs),status.toUpperCase());
  return jdbc.query(sql,(rs,n)->map(rs));
 }
 private AlertEventResponse map(java.sql.ResultSet rs)throws java.sql.SQLException{
  var ack=rs.getTimestamp("acknowledged_at");var res=rs.getTimestamp("resolved_at");
  return new AlertEventResponse(rs.getLong("id"),rs.getString("rule_key"),rs.getString("agent_id"),
   rs.getString("hostname"),rs.getString("resource"),rs.getString("severity"),rs.getString("status"),
   rs.getString("summary"),rs.getBigDecimal("observed_value"),rs.getBigDecimal("threshold_value"),
   rs.getTimestamp("first_seen_at").toLocalDateTime(),rs.getTimestamp("last_seen_at").toLocalDateTime(),
   ack==null?null:ack.toLocalDateTime(),rs.getString("acknowledged_by"),res==null?null:res.toLocalDateTime());
 }
 @Transactional public void acknowledge(long id,String who){
  int n=jdbc.update("UPDATE alert_events SET status='ACKNOWLEDGED',acknowledged_at=UTC_TIMESTAMP(6),acknowledged_by=? WHERE id=? AND status='FIRING'",
   who==null||who.isBlank()?"operator":who,id);
  if(n==0){Integer c=jdbc.queryForObject("SELECT COUNT(*) FROM alert_events WHERE id=?",Integer.class,id);
   if(c==null||c==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Alert not found");
   throw new ResponseStatusException(HttpStatus.CONFLICT,"Alert is no longer firing");}
 }
 @Transactional(readOnly=true) public List<AlertRuleResponse> listRules(){
  return jdbc.query("SELECT id,rule_key,display_name,metric_key,warning_threshold,critical_threshold,enabled FROM alert_rules ORDER BY id",
   (rs,n)->new AlertRuleResponse(rs.getLong("id"),rs.getString("rule_key"),rs.getString("display_name"),
   rs.getString("metric_key"),rs.getBigDecimal("warning_threshold"),rs.getBigDecimal("critical_threshold"),rs.getBoolean("enabled")));
 }
 @Transactional public void updateRule(long id,UpdateAlertRuleRequest req){
  if(req.criticalThreshold().compareTo(req.warningThreshold())<=0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Critical threshold must exceed warning threshold");
  int n=jdbc.update("UPDATE alert_rules SET warning_threshold=?,critical_threshold=?,enabled=? WHERE id=?",
   req.warningThreshold(),req.criticalThreshold(),req.enabled(),id);
  if(n==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Alert rule not found");
 }
}
