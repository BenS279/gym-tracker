import { ClientAppEditor } from "../components/client-app/ClientAppEditor";

export function ClientAppPage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Client app</h1>
          <p>Customise the experience your clients see in their app.</p>
        </div>
      </div>
      <ClientAppEditor />
    </>
  );
}
