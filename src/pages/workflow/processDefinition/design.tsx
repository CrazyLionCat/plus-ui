import { PageContainer } from '@ant-design/pro-components';
import { history, useLocation } from '@umijs/max';
import { useMemo } from 'react';
import { useWarmFlowFrame } from '@/utils/useWarmFlowFrame';
import { appEnv } from '@/utils/env';

export default function WorkflowProcessDefinitionDesignPage() {
  const location = useLocation();
  const iframeUrl = useMemo(() => {
    const search = new URLSearchParams(location.search);
    const definitionId = search.get('definitionId') || '';
    const params = new URLSearchParams({
      id: definitionId
    });
    return `${appEnv.baseApi}/warm-flow-ui/index.html?${params.toString()}`;
  }, [location.search]);

  const iframe = useWarmFlowFrame(() => {
    const activeName = new URLSearchParams(location.search).get('activeName') || '0';
    history.push(`/workflow/processDefinition?activeName=${activeName}`);
  });

  return (
    <PageContainer title={false}>
      <iframe ref={iframe} title="Warm Flow Designer" src={iframeUrl} className="warm-flow-designer-iframe" />
    </PageContainer>
  );
}
