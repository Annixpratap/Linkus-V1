import { currentUser } from "@/lib/session";
import { requireRole } from "@/features/identity/service";
import { catalog } from "@/features/catalog/service";
import { domain } from "@/app/actions";
export default async function Domains() {
  const u = await currentUser();
  await requireRole(u.id, "ADMIN");
  const domains = await catalog();
  return (
    <>
      <p className="eyebrow">Administration</p>
      <h1>Domain catalog</h1>
      <div className="grid">
        {domains.map((d) => (
          <form className="card" action={domain} key={d.id}>
            <input type="hidden" name="id" value={d.id} />
            <label>
              Name
              <input
                name="name"
                defaultValue={d.name}
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                defaultValue={d.description}
                minLength={5}
                maxLength={2000}
                required
              />
            </label>
            <button>Update domain</button>
          </form>
        ))}
      </div>
      <form className="card" action={domain}>
        <h2>Add a domain</h2>
        <label>
          Name
          <input name="name" minLength={2} maxLength={100} required />
        </label>
        <label>
          Description
          <textarea
            name="description"
            minLength={5}
            maxLength={2000}
            required
          />
        </label>
        <button>Create domain</button>
      </form>
    </>
  );
}
