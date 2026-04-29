import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();

// Enable CORS for frontend development
app.use('/api/*', cors());

/**
 * Handle Workers AI Logic (Free Tier)
 */
async function getEmbedding(text, env) {
    const response = await env.AI.run('@cf/baai/bge-small-en-v1.5', {
        text: [text]
    });
    return response.data[0];
}

function cosineSimilarity(vecA, vecB) {
    let dot = 0, mA = 0, mB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dot += vecA[i] * vecB[i];
        mA += vecA[i] * vecA[i];
        mB += vecB[i] * vecB[i];
    }
    return dot / (Math.sqrt(mA) * Math.sqrt(mB));
}

async function generateAnswer(question, contextDocs, env) {
    const contextText = contextDocs.map(d => d.content).join("\n---\n");
    
    const response = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
        messages: [
            { role: 'system', content: "You are a helpful assistant. Use the provided context to answer the question. If you don't know the answer, say you don't know." },
            { role: 'user', content: `Context:\n${contextText}\n\nQuestion: ${question}` }
        ]
    });
    
    return response.response;
}

/**
 * Routes
 */

app.post('/api/add', async (c) => {
    const { content } = await c.req.json();

    if (!content) return c.json({ error: "Content is required" }, 400);

    const embedding = await getEmbedding(content, c.env);

    await c.env.DB.prepare(
        "INSERT INTO documents (content, embedding) VALUES (?, ?)"
    )
    .bind(content, JSON.stringify(embedding))
    .run();

    return c.json({ success: true, message: "Document stored" });
});

app.post('/api/ask', async (c) => {
    const { question } = await c.req.json();

    if (!question) return c.json({ error: "Question is required" }, 400);

    const queryEmbedding = await getEmbedding(question, c.env);
    const { results } = await c.env.DB.prepare("SELECT content, embedding FROM documents").all();

    if (!results || results.length === 0) {
        return c.json({ answer: "I have no knowledge yet. Add some documents first!" });
    }

    const topDocs = results
        .map(d => ({
            content: d.content,
            score: cosineSimilarity(queryEmbedding, JSON.parse(d.embedding))
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);

    const answer = await generateAnswer(question, topDocs, c.env);

    return c.json({
        answer,
        context: topDocs.map(d => d.content)
    });
});

export default app;
