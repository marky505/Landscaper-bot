export default async function handler(req, res) {
  return res.status(200).json({ 
    reply: "TEST - BACKEND IS DELETED - IF YOU SEE CASUAL CHAT, IT'S NOT MY BACKEND", 
    botEnabled: false 
  });
}
