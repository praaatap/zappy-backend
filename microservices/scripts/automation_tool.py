import requests
import time
import subprocess
import json
import argparse

def check_health(url):
    print(f"Checking application health at {url}...")
    try:
        response = requests.get(f"{url}/health", timeout=5)
        if response.status_code == 200:
            print(f"✅ Application is Up: {response.json()}")
        else:
            print(f"❌ Application health check failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Connection error: {e}")

def load_test(url, count=100):
    print(f"Starting load test on {url} with {count} requests...")
    start_time = time.time()
    success = 0
    errors = 0
    
    for i in range(count):
        try:
            resp = requests.get(url, timeout=2)
            if resp.status_code == 200:
                success += 1
            else:
                errors += 1
        except:
            errors += 1
        
        if i % 20 == 0:
            print(f"Progress: {i}/{count}...")

    end_time = time.time()
    print("\n--- Load Test Results ---")
    print(f"Total Requests: {count}")
    print(f"Success: {success}")
    print(f"Errors: {errors}")
    print(f"Duration: {end_time - start_time:.2f} seconds")
    print(f"Requests/sec: {count / (end_time - start_time):.2f}")

def cluster_status():
    print("\n--- Cluster Status (kubectl) ---")
    try:
        nodes = subprocess.run(["kubectl", "get", "nodes"], capture_output=True, text=True)
        print(nodes.stdout)
        
        pods = subprocess.run(["kubectl", "get", "pods", "-A"], capture_output=True, text=True)
        print(pods.stdout)
    except FileNotFoundError:
        print("kubectl not found. Skipping cluster status.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Zappy EKS Health & Load Test Tool")
    parser.add_argument("--url", default="http://localhost:8000", help="Base URL of the service")
    parser.add_argument("--load", action="store_true", help="Run load test")
    parser.add_argument("--count", type=int, default=50, help="Number of requests for load test")
    
    args = parser.parse_args()
    
    check_health(args.url)
    if args.load:
        load_test(args.url, args.count)
    
    cluster_status()
