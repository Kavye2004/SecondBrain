import type { Suggestion } from "@second-brain/shared/src/relations.mjs";
export type GraphChat = { id: string; title: string; links: { item_id: string; turns: number }[] };
export type Vertex = { key: string; id: string; title: string; kind: "Chat" | "Source"; edges: Map<string, number>; related?: Map<string, Suggestion> };

export function buildGraph(chats: GraphChat[], items: { id: string; title: string }[]) {
  const titles = new Map(items.map(item => [item.id, item.title]));
  const nodes = new Map<string, Vertex>();
  function node(kind: Vertex["kind"], id: string, title: string) {
    const key = kind + id;
    const vertex = nodes.get(key) ?? { key, kind, id, title, edges: new Map<string, number>() };
    nodes.set(key, vertex);
    return vertex;
  }
  for (const chat of chats) {
    const conversation = node("Chat", chat.id, chat.title);
    for (const link of chat.links) {
      const title = titles.get(link.item_id);
      if (!title) continue;
      const source = node("Source", link.item_id, title);
      conversation.edges.set(source.key, link.turns);
      source.edges.set(conversation.key, link.turns);
    }
  }
  return nodes;
}
