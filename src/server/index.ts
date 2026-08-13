import { createServerBundle } from "./app";

const port = Number(process.env.PORT || 4174);
const { httpServer } = await createServerBundle();

httpServer.listen(port, () => {
  console.log(`Games GT listening on http://localhost:${port}`);
});
