<?php

namespace App\Services;

class RemoteHostResolver
{
    /**
     * Risolve l'host e restituisce un IPv4 pubblico, oppure null se l'host non
     * esiste o se almeno uno dei suoi indirizzi appartiene a una rete non pubblica.
     */
    public function resolvePublicIp(string $host): ?string
    {
        $addresses = $this->lookup($host);

        foreach ($addresses as $address) {
            if (! filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_GLOBAL_RANGE)) {
                return null;
            }
        }

        return $addresses[0] ?? null;
    }

    /**
     * @return list<string>
     */
    protected function lookup(string $host): array
    {
        return gethostbynamel($host) ?: [];
    }
}
