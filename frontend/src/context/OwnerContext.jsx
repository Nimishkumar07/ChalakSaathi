import { createContext, useCallback, useContext, useState } from 'react';
import { useDemo } from './ProductContext.jsx';
import { demoApi } from '../services/demoApi.js';
import { useFinancialSocket } from '../hooks/useFinancialSocket.js';
import { useOwnerResource } from '../hooks/useOwnerResource.js';

const OwnerContext = createContext(null);
export const useOwner = () => useContext(OwnerContext);
export function OwnerProvider({ children }) {
  const { auth } = useDemo();
  const [version, setVersion] = useState(0);
  const invalidate = useCallback(() => setVersion(v => v + 1), []);
  const status = useFinancialSocket(auth.token, invalidate);
  const load = useCallback(signal => demoApi(auth, '/owner/dashboard', { signal }), [auth]);
  const resource = useOwnerResource(load, { live: status === 'connected', version });
  return <OwnerContext.Provider value={{ ...resource, auth, status, version, invalidate }}>{children}</OwnerContext.Provider>;
}
