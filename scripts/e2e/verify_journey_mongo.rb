require 'mongo'

mode, cleanup, namespace, data_type, record, template, flow, webhook, flow_id, task_id, execution_id, record_id = ARGV
abort 'Expected contact, integration or data type verification' unless %w[contact integration data_type].include?(mode)
abort 'Expected cleanup mode 0 or 1' unless %w[0 1].include?(cleanup)

Mongo::Logger.logger.level = Logger::WARN
client = Mongo::Client.new(ENV.fetch('MONGODB_URI'), server_selection_timeout: 5)

begin
  collections = client.database.collection_names.reject { |name| name.start_with?('tmp_', 'system.', 'admin_') }
  checks = {
    'Data Type' => ['_setup_data_types', { namespace: namespace, name: data_type }]
  }
  checks['Record'] = ['', { name: record }] unless mode == 'data_type'
  if mode == 'integration'
    checks['Template'] = [['_setup_translators', '_setup_templates'], { namespace: namespace, name: template }]
    checks['Flow'] = ['_setup_flows', { namespace: namespace, name: flow }]
    checks['Resource Path'] = [['_setup_webhooks', '_setup_plain_webhooks'], { namespace: namespace, name: webhook }] if webhook
  end
  if cleanup == '0' && execution_id && !execution_id.empty?
    ids = [flow_id, task_id, execution_id, record_id].map { |id| BSON::ObjectId.from_string(id) }
    flow_oid, task_oid, execution_oid, record_oid = ids
    checks['Flow'].last[:_id] = flow_oid
    checks['Record'].last[:_id] = record_oid
    checks['Flow execution task'] = ['', { _id: task_oid, _type: 'Setup::FlowExecution', flow_id: flow_oid, status: 'completed' }]
    checks['Flow execution'] = ['', { _id: execution_oid, task_id: task_oid, status: 'completed' }]
  end

  checks.each do |label, (suffixes, selector)|
    matches = collections.select { |name| name.end_with?(*Array(suffixes)) }
    found = matches.lazy.filter_map do |name|
      document = client[name].find(selector).limit(1).first
      [name, document] if document
    end.first

    if cleanup == '1'
      abort "ERROR: #{label} still exists in #{found.first}" if found
      puts "PASSED: #{label} cleaned up."
    else
      abort "ERROR: #{label} not found" unless found
      if label == 'Data Type' && !%w[schema snippet_id schema_id].any? { |key| found.last[key] }
        abort 'ERROR: Data Type has no schema or snippet reference'
      end
      puts "PASSED: #{label} verified in #{found.first}."
    end
  end
ensure
  client.close
end
