const dns = require('dns').promises;
const net = require('net');

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local
  if (normalized.startsWith('fe80')) return true; // Link-local
  if (normalized.startsWith('::ffff:')) {
    return isPrivateIpv4(normalized.slice(7));
  }
  return false;
}

function isPrivateIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

async function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    const err = new Error('Invalid targetUrl format');
    err.statusCode = 400;
    throw err;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    const err = new Error('targetUrl must use http or https protocol');
    err.statusCode = 400;
    throw err;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.internal')
  ) {
    const err = new Error('targetUrl cannot point to localhost or internal hostnames');
    err.statusCode = 400;
    throw err;
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      const err = new Error('targetUrl cannot point to private or loopback IP addresses');
      err.statusCode = 400;
      throw err;
    }
    return parsed.toString();
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0 || records.some((r) => isPrivateIp(r.address))) {
      const err = new Error('targetUrl resolves to a blocked private or loopback IP');
      err.statusCode = 400;
      throw err;
    }
  } catch (err) {
    if (err.statusCode) throw err;
    const dnsErr = new Error(`Unable to resolve targetUrl hostname: ${hostname}`);
    dnsErr.statusCode = 400;
    throw dnsErr;
  }

  return parsed.toString();
}

module.exports = { validateTargetUrl, isPrivateIp };
